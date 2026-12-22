// Processes every document that is not ready yet. Run with: npm run ingest
const { connectDB, isDbConnected } = require('../backend/config/db');
const Document = require('../backend/models/Document');
const { ingestDocument } = require('./ingestService');

async function main() {
  await connectDB();
  if (!isDbConnected()) process.exit(1);

  const documents = await Document.find({ status: { $ne: 'ready' } }).lean();
  for (const document of documents) {
    const { status, chunkCount, errorMessage } = await ingestDocument(document);
    console.log(`${document.originalName}: ${status}, ${errorMessage || `${chunkCount} chunks`}`);
  }
  console.log(`Done. ${documents.length} document(s) processed.`);
  process.exit(0);
}

main();
