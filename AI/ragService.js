// RAG step 6: let the LLM answer a question using only the document chunks.
const config = require('../backend/config/env');
const ollamaService = require('./ollamaService');
const { retrieve } = require('./retriever');

const NOT_FOUND = 'I could not find this in your documents.';

function buildPrompt(question, chunks) {
  const context = chunks.map((chunk) => `[${chunk.documentName}]\n${chunk.text}`).join('\n\n---\n\n');

  return `Answer the question using only the document text below.
If the document text does not contain the answer, reply exactly: ${NOT_FOUND}
Keep the answer short. Do not use outside knowledge.

DOCUMENT TEXT:
${context}

QUESTION: ${question}
ANSWER:`;
}

async function answerQuestion(question) {
  const chunks = await retrieve(question);
  if (!chunks.length) return { answer: NOT_FOUND, sources: [] };

  const result = await ollamaService.generate({
    model: config.ollama.defaultModel,
    prompt: buildPrompt(question, chunks),
    options: { temperature: 0 }, // 0 = stick to the facts, no creative wording
  });

  const sources = chunks.map(({ documentName, chunkIndex, score }) => ({ documentName, chunkIndex, score }));
  return { answer: result.response.trim(), sources };
}

module.exports = { answerQuestion };
