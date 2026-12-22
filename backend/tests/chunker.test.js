const test = require('node:test');
const assert = require('node:assert');
const { chunkText, CHUNK_SIZE } = require('../../AI/chunker');

test('short text stays in one chunk and empty text gives none', () => {
  assert.deepStrictEqual(chunkText('Hello world.'), ['Hello world.']);
  assert.deepStrictEqual(chunkText(''), []);
});

test('long text keeps every sentence whole in some chunk', () => {
  const sentences = Array.from({ length: 200 }, (_, i) => `This is sentence number ${i}.`);
  const chunks = chunkText(sentences.join(' '));
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((c) => c.length <= CHUNK_SIZE));
  assert.ok(sentences.every((s) => chunks.some((c) => c.includes(s))));
});

test('text without spaces is still split', () => {
  const chunks = chunkText('a'.repeat(2500));
  assert.ok(chunks.length > 1 && chunks.every((c) => c.length <= CHUNK_SIZE));
});
