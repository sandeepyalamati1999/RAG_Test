// RAG step 2: split long text into small overlapping chunks.
const CHUNK_SIZE = 1000; // most characters in one chunk
const OVERLAP = 200; // characters repeated from the previous chunk

// Best places to cut: end of paragraph, then end of sentence, then between words.
const BREAKS = [/\n\n/g, /[.!?]\s/g, /\s/g];

function findEnd(text, start) {
  const limit = start + CHUNK_SIZE;
  if (limit >= text.length) return text.length;

  // Look only in the second half, so chunks don't become too small.
  const half = start + CHUNK_SIZE / 2;
  const part = text.slice(half, limit);
  for (const pattern of BREAKS) {
    const last = [...part.matchAll(pattern)].pop();
    if (last) return half + last.index + last[0].length;
  }
  return limit;
}

function findNextStart(text, end) {
  const from = end - OVERLAP;
  const part = text.slice(from, end);
  for (const pattern of BREAKS) {
    const first = [...part.matchAll(pattern)][0];
    if (first && first.index + first[0].length < part.length) return from + first.index + first[0].length;
  }
  return from;
}

function chunkText(text) {
  const chunks = [];
  let start = 0;
  while (start < text.length) {
    const end = findEnd(text, start);
    const chunk = text.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end === text.length) break;
    start = findNextStart(text, end);
  }
  return chunks;
}

module.exports = { chunkText, CHUNK_SIZE };
