const test = require('node:test');
const assert = require('node:assert/strict');
const { validateGenerateBody, validateLogsQuery } = require('../utils/validators');

test('rejects empty or missing prompts', () => {
  assert.throws(() => validateGenerateBody({ prompt: '   ', model: 'llama3.2:3b' }), { code: 'EMPTY_PROMPT' });
  assert.throws(() => validateGenerateBody({ model: 'llama3.2:3b' }), { code: 'INVALID_REQUEST' });
  assert.throws(() => validateGenerateBody({ prompt: 42 }), { code: 'INVALID_REQUEST' });
  assert.throws(() => validateGenerateBody(null), { code: 'INVALID_REQUEST' });
});

test('rejects invalid model names and defaults when omitted', () => {
  assert.throws(() => validateGenerateBody({ prompt: 'hi', model: { $ne: 1 } }), { code: 'INVALID_REQUEST' });
  assert.equal(validateGenerateBody({ prompt: 'hi' }).model, 'llama3.2:3b');
  assert.equal(validateGenerateBody({ prompt: 'hi' }).stream, false);
  assert.equal(validateGenerateBody({ prompt: 'hi', stream: true }).stream, true);
  assert.throws(() => validateGenerateBody({ prompt: 'hi', stream: 'yes' }), { code: 'INVALID_REQUEST' });
});

test('validates log query params', () => {
  assert.deepEqual(validateLogsQuery({}), { page: 1, limit: 10, status: undefined, model: undefined });
  assert.throws(() => validateLogsQuery({ page: '0' }));
  assert.throws(() => validateLogsQuery({ limit: '500' }));
  assert.throws(() => validateLogsQuery({ status: 'pending' }));
});
