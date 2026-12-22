// RAG step 1: turn a PDF, DOCX or TXT file into plain text.
const fs = require('fs/promises');
const path = require('path');
const mammoth = require('mammoth');
const { PDFParse } = require('pdf-parse');
const AppError = require('../backend/utils/AppError');

async function readPdf(filePath) {
  const parser = new PDFParse({ data: await fs.readFile(filePath) });
  try {
    const result = await parser.getText({ pageJoiner: '' }); // no "page 1 of 3" markers
    return result.text;
  } finally {
    await parser.destroy();
  }
}

async function readDocx(filePath) {
  const result = await mammoth.extractRawText({ path: filePath });
  return result.value;
}

function readTxt(filePath) {
  return fs.readFile(filePath, 'utf8');
}

const READERS = { '.pdf': readPdf, '.docx': readDocx, '.txt': readTxt };

function cleanText(text) {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ') // many spaces -> one space
    .replace(/ ?\n ?/g, '\n') // no spaces around line breaks
    .replace(/\n{3,}/g, '\n\n') // at most one empty line
    .trim();
}

async function extractText(filePath) {
  const readFile = READERS[path.extname(filePath).toLowerCase()];
  if (!readFile) throw new AppError('Only PDF, DOCX and TXT files are supported.', 400, 'INVALID_FILE_TYPE');

  let text;
  try {
    text = cleanText(await readFile(filePath));
  } catch (err) {
    const reason = err.code === 'ENOENT' ? 'the file is missing.' : err.message;
    throw new AppError(`Could not read the file: ${reason}`, 422, 'EXTRACTION_FAILED');
  }

  if (!text) throw new AppError('No text found. The file may be empty or a scanned image.', 422, 'NO_TEXT_FOUND');
  return text;
}

module.exports = { extractText };
