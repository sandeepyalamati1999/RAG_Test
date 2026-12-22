const AppError = require('./AppError');
const config = require('../config/env');

const MODEL_NAME_PATTERN = /^[A-Za-z0-9._:\/-]{1,200}$/;

function validateGenerateBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError('Request body must be a JSON object with "prompt" and "model".', 400, 'INVALID_REQUEST');
  }
  const { prompt, model } = body;

  if (prompt === undefined || prompt === null || typeof prompt !== 'string') {
    throw new AppError('"prompt" is required and must be text.', 400, 'INVALID_REQUEST');
  }
  if (prompt.trim().length === 0) {
    throw new AppError('Prompt cannot be empty. Please enter a question or some text.', 400, 'EMPTY_PROMPT');
  }
  if (prompt.length > config.maxPromptLength) {
    throw new AppError(`Prompt is too long (${prompt.length} characters). The limit is ${config.maxPromptLength}.`, 400, 'PROMPT_TOO_LONG');
  }

  const selectedModel = model === undefined || model === null || model === '' ? config.ollama.defaultModel : model;
  if (typeof selectedModel !== 'string' || !MODEL_NAME_PATTERN.test(selectedModel)) {
    throw new AppError('"model" must be a valid Ollama model name.', 400, 'INVALID_REQUEST');
  }

  const { stream } = body;
  if (stream !== undefined && typeof stream !== 'boolean') {
    throw new AppError('"stream" must be true or false.', 400, 'INVALID_REQUEST');
  }

  return { prompt, model: selectedModel, stream: stream === true };
}

function validateLogsQuery(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 10 : Number(query.limit);

  if (!Number.isInteger(page) || page < 1) {
    throw new AppError('"page" must be a positive integer.', 400, 'INVALID_REQUEST');
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError('"limit" must be an integer between 1 and 100.', 400, 'INVALID_REQUEST');
  }
  const status = query.status ? String(query.status) : undefined;
  if (status && !['success', 'failed'].includes(status)) {
    throw new AppError('"status" must be "success" or "failed".', 400, 'INVALID_REQUEST');
  }
  const model = query.model ? String(query.model) : undefined;
  if (model && !MODEL_NAME_PATTERN.test(model)) {
    throw new AppError('"model" filter is not a valid model name.', 400, 'INVALID_REQUEST');
  }
  return { page, limit, status, model };
}

module.exports = { validateGenerateBody, validateLogsQuery };
