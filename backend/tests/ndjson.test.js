const test = require('node:test');
const assert = require('node:assert/strict');
const { createLineSplitter } = require('../../AI/ndjson');

test('returns only complete lines and buffers partial ones across chunks', () => {
  const s = createLineSplitter();
  assert.deepEqual(s.push('{"a":1}\n{"b"'), ['{"a":1}']);
  assert.deepEqual(s.push(':2}\n\n{"c":3}'), ['{"b":2}']);
  assert.deepEqual(s.flush(), ['{"c":3}']);
  assert.deepEqual(s.flush(), []);
});
