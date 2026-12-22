// RAG step 4: save chunks in Qdrant and search them by meaning.
const { randomUUID } = require('crypto');
const { QdrantClient } = require('@qdrant/js-client-rest');
const config = require('../backend/config/env');
const AppError = require('../backend/utils/AppError');

const { url, collection } = config.vectorDb;
const client = new QdrantClient({ url, checkCompatibility: false });

// Turn Qdrant failures into a clear error.
async function run(action) {
  try {
    return await action();
  } catch (err) {
    throw new AppError(`Vector database error at ${url}: ${err.message}. Is Qdrant running?`, 503, 'VECTOR_DB_ERROR');
  }
}

async function collectionExists() {
  return (await client.collectionExists(collection)).exists;
}

// A collection is like a table. All its vectors must have the same size.
async function createCollectionIfMissing(size) {
  if (await collectionExists()) return;
  try {
    await client.createCollection(collection, { vectors: { size, distance: 'Cosine' } });
  } catch (err) {
    if (!(await collectionExists())) throw err; // another upload may have just created it
  }
}

function saveChunks(document, chunks, vectors) {
  const documentId = String(document._id);
  const points = chunks.map((text, i) => ({
    id: randomUUID(),
    vector: vectors[i],
    payload: { documentId, documentName: document.originalName, chunkIndex: i, text },
  }));

  return run(async () => {
    await createCollectionIfMissing(vectors[0].length);
    // Remove old chunks first, so processing a document again makes no duplicates.
    await client.delete(collection, {
      wait: true,
      filter: { must: [{ key: 'documentId', match: { value: documentId } }] },
    });
    for (let i = 0; i < points.length; i += 100) {
      await client.upsert(collection, { wait: true, points: points.slice(i, i + 100) });
    }
  });
}

function searchChunks(vector, limit = 4) {
  return run(async () => {
    if (!(await collectionExists())) return [];
    const { points } = await client.query(collection, { query: vector, limit, with_payload: true });
    return points.map((point) => ({ score: point.score, ...point.payload }));
  });
}

module.exports = { saveChunks, searchChunks };
