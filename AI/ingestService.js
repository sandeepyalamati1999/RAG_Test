// Runs RAG steps 1 to 4 for one uploaded document.
const path = require('path');
const Document = require('../backend/models/Document');
const { UPLOAD_DIR } = require('../backend/utils/upload');
const { extractText } = require('./textExtractor');
const { chunkText } = require('./chunker');
const { embedTexts } = require('./embeddingService');
const { saveChunks } = require('./vectorStore');

// Never throws: a problem is saved on the document as status "failed".
async function ingestDocument(document) {
  let result;
  try {
    const text = await extractText(path.join(UPLOAD_DIR, document.storedName)); // step 1
    const chunks = chunkText(text); // step 2
    const vectors = await embedTexts(chunks); // step 3
    await saveChunks(document, chunks, vectors); // step 4
    result = { status: 'ready', chunkCount: chunks.length, errorMessage: null };
  } catch (err) {
    console.error(`[ingest] ${document.originalName}: ${err.message}`);
    result = { status: 'failed', chunkCount: 0, errorMessage: err.message };
  }

  try {
    await Document.updateOne({ _id: document._id }, result);
  } catch (err) {
    console.error(`[ingest] Could not save the status of ${document.originalName}: ${err.message}`);
  }
  return result;
}

module.exports = { ingestDocument };
