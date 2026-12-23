/**
 * Thin client around the local Ollama HTTP API.
 * Uses Node's built-in fetch (Node 18+), so no extra HTTP library is needed.
 */
const config = require('../backend/config/env');
const AppError = require('../backend/utils/AppError');
const { createLineSplitter } = require('./ndjson');

const { baseUrl, timeoutMs } = config.ollama;

// Convert low-level fetch failures into clear AppErrors.
function toAppError(err, model) {
  if (err instanceof AppError) return err;
  if (err.name === 'AbortError') {
    return new AppError('Generation was cancelled by the client.', 499, 'CANCELLED');
  }
  if (err.name === 'TimeoutError') {
    return new AppError(
      `The model${model ? ` "${model}"` : ''} did not finish within ${timeoutMs >= 1000 ? `${Math.round(timeoutMs / 1000)} seconds` : `${timeoutMs} ms`}. Try a shorter prompt or increase OLLAMA_TIMEOUT_MS.`,
      504,
      'OLLAMA_TIMEOUT'
    );
  }
  const causeCode = err.cause && err.cause.code;
  if (causeCode === 'ECONNREFUSED' || causeCode === 'ENOTFOUND' || causeCode === 'ECONNRESET' || err.message === 'fetch failed') {
    return new AppError(
      `Cannot connect to Ollama at ${baseUrl}. Make sure Ollama is running (run "ollama serve").`,
      503,
      'OLLAMA_UNAVAILABLE'
    );
  }
  return new AppError(`Ollama request failed: ${err.message}`, 502, 'OLLAMA_ERROR');
}

async function ollamaFetch(path, options = {}, timeout = timeoutMs) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    signal: AbortSignal.timeout(timeout),
  });

  let body = null;
  const text = await res.text();
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { error: text };
  }
  return { ok: res.ok, status: res.status, body };
}

/**
 * List installed models, sorted into groups:
 * - textModels: local models that can generate text (shown in the dropdown)
 * - embeddingModels: embedding-only models (kept for future RAG work)
 * - cloudModels: models Ollama proxies to a remote/cloud host (excluded: local-only app)
 */
async function listModels() {
  try {
    const { ok, status, body } = await ollamaFetch('/api/tags', { method: 'GET' }, 10000);
    if (!ok) {
      throw new AppError(`Ollama returned HTTP ${status} while listing models.`, 502, 'OLLAMA_ERROR');
    }
    const models = (body && body.models) || [];
    const result = { textModels: [], embeddingModels: [], cloudModels: [] };

    for (const m of models) {
      const capabilities = Array.isArray(m.capabilities) ? m.capabilities : [];
      const info = {
        name: m.name,
        size: m.size,
        parameterSize: m.details?.parameter_size || null,
        family: m.details?.family || null,
        quantization: m.details?.quantization_level || null,
        capabilities,
      };
      const isCloud = Boolean(m.remote_host) || /-cloud$|:cloud$/.test(m.name);
      // Older Ollama versions don't report capabilities; fall back to the model family.
      const isEmbeddingOnly = capabilities.length
        ? capabilities.includes('embedding') && !capabilities.includes('completion')
        : /bert|embed/i.test(`${m.details?.family || ''} ${m.name}`);

      if (isCloud) result.cloudModels.push(info);
      else if (isEmbeddingOnly) result.embeddingModels.push(info);
      else result.textModels.push(info);
    }
    return result;
  } catch (err) {
    throw toAppError(err);
  }
}

/** Throw a clear error if `model` is not an installed local text-generation model. */
async function assertModelUsable(model) {
  const { textModels, embeddingModels, cloudModels } = await listModels();
  if (textModels.some((m) => m.name === model)) return;

  if (embeddingModels.some((m) => m.name === model)) {
    throw new AppError(`"${model}" is an embedding model and cannot generate text. Choose a text model such as ${config.ollama.defaultModel}.`, 400, 'MODEL_NOT_SUPPORTED');
  }
  if (cloudModels.some((m) => m.name === model)) {
    throw new AppError(`"${model}" is a cloud model. This app only uses local models.`, 400, 'MODEL_NOT_SUPPORTED');
  }
  throw new AppError(`Model "${model}" is not installed in Ollama. Install it with "ollama pull ${model}" or choose another model.`, 404, 'MODEL_NOT_FOUND');
}

/** Turn an Ollama error response (non-2xx) into a clear AppError. */
function ollamaHttpError(status, body, model) {
  const ollamaMsg = body && body.error ? body.error : `HTTP ${status}`;
  if (status === 404) {
    return new AppError(`Model "${model}" is not installed in Ollama (${ollamaMsg}).`, 404, 'MODEL_NOT_FOUND');
  }
  return new AppError(`The model failed to generate a response: ${ollamaMsg}`, 502, 'GENERATION_FAILED');
}

/** Non-streaming text generation. Returns Ollama's raw JSON (response text + metadata). */
async function generate({ model, prompt, options }) {
  try {
    const { ok, status, body } = await ollamaFetch('/api/generate', {
      method: 'POST',
      body: JSON.stringify({ model, prompt, options, stream: false }),
    });

    if (!ok) throw ollamaHttpError(status, body, model);
    if (!body || typeof body.response !== 'string') {
      throw new AppError('Ollama returned an unexpected response format.', 502, 'GENERATION_FAILED');
    }
    return body;
  } catch (err) {
    throw toAppError(err, model);
  }
}

/**
 * Streaming text generation.
 *
 * Ollama sends one JSON object per line: {"response":"<text piece>","done":false} ...
 * and a final {"done":true, prompt_eval_count, eval_count, total_duration, ...}.
 *
 * - onStart() is called once Ollama has accepted the request (so errors such as
 *   "model not found" happen BEFORE the caller starts streaming to the browser).
 * - onChunk(text) is called for every piece of generated text.
 * - `signal` lets the caller cancel (e.g. the browser disconnected).
 *
 * Returns the final metadata object with `response` set to the full text.
 * On failure the thrown AppError carries `partialResponse` (text received so far).
 */
async function generateStream({ model, prompt, signal, onStart, onChunk }) {
  const signals = [AbortSignal.timeout(timeoutMs)];
  if (signal) signals.push(signal);

  let fullText = '';
  try {
    const res = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt, stream: true }),
      signal: AbortSignal.any(signals),
    });

    if (!res.ok) {
      let body = null;
      try {
        body = await res.json();
      } catch {
        /* ignore */
      }
      throw ollamaHttpError(res.status, body, model);
    }

    onStart?.();

    const splitter = createLineSplitter();
    const decoder = new TextDecoder();
    let finalMeta = null;

    const handleLine = (line) => {
      let obj;
      try {
        obj = JSON.parse(line);
      } catch {
        throw new AppError('Ollama sent an invalid stream line.', 502, 'GENERATION_FAILED');
      }
      if (obj.error) {
        throw new AppError(`The model failed while generating: ${obj.error}`, 502, 'GENERATION_FAILED');
      }
      if (typeof obj.response === 'string' && obj.response) {
        fullText += obj.response;
        onChunk?.(obj.response);
      }
      if (obj.done) finalMeta = obj;
    };

    for await (const chunk of res.body) {
      for (const line of splitter.push(decoder.decode(chunk, { stream: true }))) handleLine(line);
    }
    for (const line of splitter.flush()) handleLine(line);

    if (!finalMeta) {
      throw new AppError('The Ollama stream ended unexpectedly before the response was complete.', 502, 'GENERATION_FAILED');
    }
    return { ...finalMeta, response: fullText };
  } catch (err) {
    const appErr = toAppError(err, model);
    appErr.partialResponse = fullText || null;
    throw appErr;
  }
}

/** Turn a list of texts into embedding vectors (one vector per text, same order). */
async function embed({ model, texts }) {
  try {
    const { ok, status, body } = await ollamaFetch('/api/embed', {
      method: 'POST',
      body: JSON.stringify({ model, input: texts }),
    });
    if (status === 404) throw ollamaHttpError(status, body, model);
    if (!ok || body?.embeddings?.length !== texts.length) {
      throw new AppError(`Could not create embeddings: ${body?.error || 'unexpected response from Ollama'}`, 502, 'EMBEDDING_FAILED');
    }
    return body.embeddings;
  } catch (err) {
    throw toAppError(err, model);
  }
}

/** Quick connectivity check used by the health endpoint. */
async function ping() {
  try {
    const { ok, body } = await ollamaFetch('/api/version', { method: 'GET' }, 3000);
    return { reachable: ok, version: body?.version || null };
  } catch {
    return { reachable: false, version: null };
  }
}

module.exports = { listModels, assertModelUsable, generate, generateStream, embed, ping };
