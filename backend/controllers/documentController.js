const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const mammoth = require('mammoth');
const Document = require('../models/Document');
const AppError = require('../utils/AppError');
const { assertDb } = require('../services/logService');
const { UPLOAD_DIR } = require('../utils/upload');
const { ingestDocument } = require('../../AI/ingestService');

function checkDb(req, res, next) {
  assertDb();
  next();
}

// POST /api/documents
async function uploadDocument(req, res) {
  if (!req.file) throw new AppError('Please select a file to upload.', 400, 'NO_FILE');

  const { originalname, filename, size } = req.file;
  const document = await Document.create({ originalName: originalname, storedName: filename, size });
  res.status(201).json({ success: true, data: document });

  // Runs in the background, so the user does not wait. The status shows the progress.
  ingestDocument(document);
}

// GET /api/documents
async function getDocuments(req, res) {
  const documents = await Document.find().sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: documents });
}

// Browsers cannot display DOCX, so show it as a simple HTML page.
async function sendDocxAsHtml(res, filePath) {
  let html;
  try {
    html = (await mammoth.convertToHtml({ path: filePath })).value;
  } catch {
    throw new AppError('This DOCX file could not be opened. It may be damaged.', 422, 'INVALID_DOCX');
  }

  // Block scripts, since the content comes from an uploaded file.
  res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'");
  res.type('html').send(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body { max-width: 800px; margin: 2rem auto; padding: 0 1rem; font-family: system-ui, sans-serif; line-height: 1.6; }
  table { border-collapse: collapse; width: 100%; }
  td, th { border: 1px solid #ccc; padding: 0.4rem 0.6rem; }
  img { max-width: 100%; }
</style>
</head>
<body>${html}</body>
</html>`);
}

// GET /api/documents/:id/file
async function viewDocument(req, res) {
  const { id } = req.params;
  const document = mongoose.isValidObjectId(id) ? await Document.findById(id) : null;
  const filePath = document && path.join(UPLOAD_DIR, document.storedName);
  if (!document || !fs.existsSync(filePath)) {
    throw new AppError('Document not found.', 404, 'DOCUMENT_NOT_FOUND');
  }
  if (filePath.endsWith('.docx')) return sendDocxAsHtml(res, filePath);

  // "inline" opens the file in the browser instead of downloading it.
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(document.originalName)}`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(document.storedName, { root: UPLOAD_DIR });
}

module.exports = { checkDb, uploadDocument, getDocuments, viewDocument };
