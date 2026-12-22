const { randomUUID } = require('crypto');
const config = require('../backend/config/env');
const ollamaService = require('./ollamaService');
const logService = require('../backend/services/logService');
const usageService = require('../backend/services/usageService');
const { extractUsage, extractMetrics, nsToMs } = require('./tokenUsage');
const { calculateApiCost, calculateInfraCost } = require('./costCalculator');
const { validateGenerateBody, validateLogsQuery } = require('../backend/utils/validators');

// ---------------------------------------------------------------------------
// Helpers shared by the normal and the streaming generate paths
// ---------------------------------------------------------------------------

/** Save a failed request (never throws) and attach requestId/logged to the error. */
async function recordFailure(err, { requestId, model, prompt, startedAt, streamed, timeToFirstTokenMs = null }) {
  const { saved } = await logService.saveLog({
    requestId,
    modelName: model,
    prompt,
    response: err.partialResponse || null, // text generated before the failure, if any
    responseTimeMs: Date.now() - startedAt,
    timeToFirstTokenMs,
    streamed,
    estimatedCost: 0,
    currency: config.cost.currency,
    status: 'failed',
    errorCode: err.code || 'GENERATION_FAILED',
    errorMessage: err.message,
  });
  err.requestId = requestId;
  err.logged = saved;
  return err;
}

/** Compute usage/cost, save the success log, and build the response payload. */
async function recordSuccess(ollamaResult, { requestId, model, prompt, startedAt, streamed, timeToFirstTokenMs = null }) {
  const currency = config.cost.currency;
  const responseTimeMs = Date.now() - startedAt;
  const usage = extractUsage(ollamaResult);
  const metrics = extractMetrics(ollamaResult);
  const apiCost = calculateApiCost(model, usage);
  const executionMs = nsToMs(metrics.totalDuration);
  const infraCost = calculateInfraCost(executionMs ?? responseTimeMs);

  // The generation already succeeded; a logging failure only adds a warning.
  const logResult = await logService.saveLog({
    requestId,
    modelName: model,
    prompt,
    response: ollamaResult.response,
    ...usage,
    responseTimeMs,
    timeToFirstTokenMs,
    streamed,
    ollamaMetrics: metrics,
    estimatedCost: apiCost.amount,
    infraCostEstimate: infraCost,
    currency,
    pricingProvider: apiCost.provider,
    status: 'success',
  });

  const warnings = [];
  if (!usage.usageAvailable) {
    warnings.push('Token usage data is unavailable: Ollama did not return prompt_eval_count/eval_count for this request.');
  }
  if (!logResult.saved) {
    warnings.push('The response was generated, but the request could not be saved to the logs (database unavailable).');
  }

  return {
    requestId,
    model,
    response: ollamaResult.response,
    streamed,
    usage,
    timing: {
      responseTimeMs,
      timeToFirstTokenMs,
      totalDurationMs: nsToMs(metrics.totalDuration),
      loadDurationMs: nsToMs(metrics.loadDuration),
      promptEvalDurationMs: nsToMs(metrics.promptEvalDuration),
      evalDurationMs: nsToMs(metrics.evalDuration),
    },
    cost: {
      currency,
      apiCost: apiCost.amount,
      pricingProvider: apiCost.provider,
      infraCostEstimate: infraCost,
    },
    logged: logResult.saved,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// POST /api/llm/generate
//   body: { prompt, model, stream? }
//   stream=false (default) -> one JSON response
//   stream=true            -> NDJSON stream of events (see generateStreaming)
// ---------------------------------------------------------------------------
async function generate(req, res) {
  const { prompt, model, stream } = validateGenerateBody(req.body);
  if (stream) return generateStreaming(req, res, { prompt, model });

  const requestId = randomUUID();
  let startedAt = Date.now();

  let ollamaResult;
  try {
    await ollamaService.assertModelUsable(model);
    startedAt = Date.now(); // time only the generation itself
    ollamaResult = await ollamaService.generate({ model, prompt });
    console.log('>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>prommpt' , ollamaResult)
  } catch (err) {
    // Record the failure, then let the error handler send the response.
    throw await recordFailure(err, { requestId, model, prompt, startedAt, streamed: false });
  }

  const data = await recordSuccess(ollamaResult, { requestId, model, prompt, startedAt, streamed: false });
  res.json({ success: true, data });
}

/**
 * Streaming mode. The response is NDJSON (one JSON event per line):
 *   {"type":"start","requestId":"...","model":"..."}
 *   {"type":"chunk","text":"..."}            (many)
 *   {"type":"done","data":{...same shape as the non-streaming "data"...}}
 *   {"type":"error","error":{"code","message","requestId","logged"}}   (instead of "done")
 *
 * Errors that happen BEFORE any text is generated (model not installed, Ollama down)
 * are returned as a normal JSON error with the proper HTTP status.
 */
async function generateStreaming(req, res, { prompt, model }) {
  const requestId = randomUUID();
  let startedAt = Date.now();
  let streamStarted = false;
  let timeToFirstTokenMs = null;

  // If the browser disconnects (e.g. user clicks Stop), cancel the Ollama generation.
  const clientAbort = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) clientAbort.abort();
  });

  const send = (event) => {
    if (!res.writableEnded && !res.destroyed) res.write(`${JSON.stringify(event)}\n`);
  };

  try {
    await ollamaService.assertModelUsable(model);
    startedAt = Date.now();

    const ollamaResult = await ollamaService.generateStream({
      model,
      prompt,
      signal: clientAbort.signal,
      onStart: () => {
        streamStarted = true;
        res.status(200);
        res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('X-Accel-Buffering', 'no'); // disable buffering in reverse proxies
        res.flushHeaders();
        send({ type: 'start', requestId, model });
      },
      onChunk: (text) => {
        if (timeToFirstTokenMs === null) timeToFirstTokenMs = Date.now() - startedAt;
        send({ type: 'chunk', text });
      },
    });

    const data = await recordSuccess(ollamaResult, { requestId, model, prompt, startedAt, streamed: true, timeToFirstTokenMs });
    send({ type: 'done', data });
    res.end();
  } catch (err) {
    const appErr = await recordFailure(err, { requestId, model, prompt, startedAt, streamed: true, timeToFirstTokenMs });
    if (!streamStarted) throw appErr; // normal JSON error response via the error handler

    // Headers are already sent, so report the error as a stream event.
    send({
      type: 'error',
      error: { code: appErr.code || 'GENERATION_FAILED', message: appErr.message, requestId, logged: appErr.logged },
    });
    res.end();
  }
}

// GET /api/llm/models
async function getModels(req, res) {
  const models = await ollamaService.listModels();
  res.json({
    success: true,
    data: {
      models: models.textModels,
      embeddingModels: models.embeddingModels, // reserved for future RAG work
      excludedCloudModels: models.cloudModels.map((m) => m.name),
      defaultModel: config.ollama.defaultModel,
    },
  });
}

// GET /api/llm/logs
async function getLogs(req, res) {
  const query = validateLogsQuery(req.query);
  const [result, models] = await Promise.all([logService.getLogs(query), logService.getDistinctModels()]);
  res.json({ success: true, data: { ...result, availableModels: models } });
}

// GET /api/llm/logs/:id
async function getLogById(req, res) {
  const log = await logService.getLogById(req.params.id);
  res.json({ success: true, data: log });
}

// GET /api/llm/usage
async function getUsage(req, res) {
  const stats = await usageService.getUsageStats();
  res.json({ success: true, data: stats });
}

module.exports = { generate, getModels, getLogs, getLogById, getUsage };
