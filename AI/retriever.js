// RAG step 5: find the document chunks that best match a question.
const { embedTexts } = require('./embeddingService');
const { searchChunks } = require('./vectorStore');

const MAX_CHUNKS = 3; // chunks given to the LLM; more chunks = slower answers
const MIN_SCORE = 0.4; // below this, a chunk is not related to the question

async function retrieve(question) {
  const [vector] = await embedTexts([question]);
  const chunks = await searchChunks(vector, MAX_CHUNKS);
  return chunks.filter((chunk) => chunk.score >= MIN_SCORE);
}

module.exports = { retrieve };
