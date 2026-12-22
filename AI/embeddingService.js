// RAG step 3: turn text into vectors (lists of numbers that represent meaning).
const config = require('../backend/config/env');
const ollamaService = require('./ollamaService');

const BATCH_SIZE = 16; // texts sent to Ollama in one request

async function embedTexts(texts) {
  const vectors = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    vectors.push(...(await ollamaService.embed({ model: config.ollama.embeddingModel, texts: batch })));
  }
  return vectors;
}

// How close two vectors are in meaning: a higher score means more similar (1 = same direction).
function cosineSimilarity(a, b) {
  let dot = 0;
  let sizeA = 0;
  let sizeB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    sizeA += a[i] * a[i];
    sizeB += b[i] * b[i];
  }
  return dot / (Math.sqrt(sizeA) * Math.sqrt(sizeB));
}

module.exports = { embedTexts, cosineSimilarity };
