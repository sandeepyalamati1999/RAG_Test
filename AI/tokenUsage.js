/**
 * Extract token usage and timing from an Ollama /api/generate response.
 * Uses ONLY the values Ollama returns - nothing is estimated.
 * Missing values stay `null` so they are never mistaken for zero.
 */
function readCount(value) {
  return Number.isInteger(value) && value >= 0 ? value : null;
}

function extractUsage(ollamaResponse = {}) {
  const inputTokens = readCount(ollamaResponse.prompt_eval_count);
  const outputTokens = readCount(ollamaResponse.eval_count);
  const usageAvailable = inputTokens !== null && outputTokens !== null;

  return {
    inputTokens,
    outputTokens,
    totalTokens: usageAvailable ? inputTokens + outputTokens : null,
    usageAvailable,
  };
}

function extractMetrics(ollamaResponse = {}) {
  return {
    totalDuration: readCount(ollamaResponse.total_duration),
    loadDuration: readCount(ollamaResponse.load_duration),
    promptEvalDuration: readCount(ollamaResponse.prompt_eval_duration),
    evalDuration: readCount(ollamaResponse.eval_duration),
  };
}

// Ollama durations are in nanoseconds.
function nsToMs(ns) {
  return ns === null || ns === undefined ? null : Math.round(ns / 1e6);
}

module.exports = { extractUsage, extractMetrics, nsToMs };
