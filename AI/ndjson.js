/**
 * Newline-delimited JSON ("NDJSON") helper.
 * Network chunks can end in the middle of a line, so we keep the unfinished
 * tail in a buffer and only return complete lines.
 */
function createLineSplitter() {
  let buffer = '';
  return {
    push(text) {
      buffer += text;
      const lines = buffer.split('\n');
      buffer = lines.pop(); // last piece may be incomplete
      return lines.filter((l) => l.trim() !== '');
    },
    flush() {
      const rest = buffer.trim();
      buffer = '';
      return rest ? [rest] : [];
    },
  };
}

module.exports = { createLineSplitter };
