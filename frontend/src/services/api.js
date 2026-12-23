// All communication with the backend API lives here.
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
  } catch {
    throw new Error('Cannot reach the backend API. Make sure the backend server is running (npm run dev in /backend).');
  }

  let body = null;
  try {
    body = await res.json();
  } catch {
    // non-JSON response (e.g. proxy error page)
  }

  if (!res.ok || !body || body.success === false) throw toApiError(res.status, body);
  return body.data;
}

function toApiError(status, body) {
  const message =
    body?.error?.message ||
    (status === 502 || status === 504
      ? 'Cannot reach the backend API. Make sure the backend server is running.'
      : `Request failed with status ${status}.`);
  const error = new Error(message);
  error.code = body?.error?.code;
  error.requestId = body?.error?.requestId;
  error.status = status;
  return error;
}

/**
 * Streaming generation. The backend answers with NDJSON (one JSON event per line):
 *   start -> chunk, chunk, ... -> done   (or error)
 * `onChunk(text)` is called for every piece of text as it arrives.
 * Resolves with the final `data` object (same shape as the non-streaming response).
 * Pass an AbortSignal to stop the generation.
 */
async function generateStream(prompt, model, { onChunk, onStart, signal } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}/api/llm/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, model, stream: true }),
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new Error('Cannot reach the backend API. Make sure the backend server is running (npm run dev in /backend).');
  }

  // Errors before streaming starts (bad input, model not installed, Ollama down) come back as normal JSON.
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !contentType.includes('ndjson')) {
    let body = null;
    try {
      body = await res.json();
    } catch {
      /* ignore */
    }
    throw toApiError(res.status, body);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let result = null;

  const handleLine = (line) => {
    if (!line.trim()) return;
    const event = JSON.parse(line);
    if (event.type === 'start') onStart?.(event);
    else if (event.type === 'chunk') onChunk?.(event.text);
    else if (event.type === 'done') result = event.data;
    else if (event.type === 'error') {
      const error = new Error(event.error.message);
      error.code = event.error.code;
      error.requestId = event.error.requestId;
      throw error;
    }
  };

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop(); // keep an incomplete last line for the next chunk
    lines.forEach(handleLine);
  }
  handleLine(buffer);

  if (!result) throw new Error('The connection closed before the response was complete.');
  return result;
}

export const api = {
  getHealth: () => request('/health'),
  getModels: () => request('/llm/models'),
  generate: (prompt, model) =>
    request('/llm/generate', { method: 'POST', body: JSON.stringify({ prompt, model }) }),
  generateStream,
  getLogs: ({ page = 1, limit = 10, model = '', status = '' } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (model) params.set('model', model);
    if (status) params.set('status', status);
    return request(`/llm/logs?${params}`);
  },
  getLog: (id) => request(`/llm/logs/${encodeURIComponent(id)}`),
  getUsage: () => request('/llm/usage'),
  askDocuments: (question) => request('/rag/ask', { method: 'POST', body: JSON.stringify({ question }) }),
  getDocuments: () => request('/documents'),
  getDocumentUrl: (id) => `${API_BASE}/api/documents/${id}/file`,
  uploadDocument: (file) => {
    const body = new FormData();
    body.append('file', file);
    // Empty headers let the browser set the multipart content type.
    return request('/documents', { method: 'POST', headers: {}, body });
  },
};
