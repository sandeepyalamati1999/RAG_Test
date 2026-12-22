// Loads environment variables once and exposes a typed, validated config object.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

function toNumber(value, fallback) {
  if (value === undefined || value === null || String(value).trim() === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function toOptionalNumber(value) {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

const config = {
  port: toNumber(process.env.PORT, 5000),
  corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),

  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/local_llm_playground',

  ollama: {
    baseUrl: (process.env.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/+$/, ''),
    defaultModel: process.env.DEFAULT_MODEL || 'llama3.2:3b',
    embeddingModel: process.env.EMBEDDING_MODEL || 'bge-m3:latest',
    timeoutMs: toNumber(process.env.OLLAMA_TIMEOUT_MS, 120000),
  },

  vectorDb: {
    url: process.env.VECTOR_DB_URL || 'http://localhost:6335',
    collection: process.env.VECTOR_COLLECTION || 'document_chunks',
  },

  maxPromptLength: toNumber(process.env.MAX_PROMPT_LENGTH, 20000),

  cost: {
    currency: process.env.COST_CURRENCY || 'INR',
    infraCostPerHour: toOptionalNumber(process.env.INFRA_COST_PER_HOUR),
  },
};

module.exports = config;
