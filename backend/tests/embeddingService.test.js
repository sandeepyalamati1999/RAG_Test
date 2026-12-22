const test = require('node:test');
const assert = require('node:assert');
const { embedTexts, cosineSimilarity } = require('../../AI/embeddingService');

test('cosineSimilarity compares direction, not length', () => {
  assert.strictEqual(cosineSimilarity([1, 0], [5, 0]), 1);
  assert.strictEqual(cosineSimilarity([1, 0], [0, 1]), 0);
});

test('embedTexts returns one vector per text, in order, across batches', async (t) => {
  t.mock.method(global, 'fetch', async (url, options) => {
    const { input } = JSON.parse(options.body);
    return new Response(JSON.stringify({ embeddings: input.map((text) => [Number(text)]) }));
  });
  const texts = Array.from({ length: 40 }, (_, i) => String(i));
  assert.deepStrictEqual(await embedTexts(texts), texts.map((text) => [Number(text)]));
  assert.strictEqual(fetch.mock.callCount(), 3);
});
