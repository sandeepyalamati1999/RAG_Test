const test = require('node:test');
const assert = require('node:assert/strict');
const { MODEL_PRICING } = require('../config/pricing');
const { calculateApiCost } = require('../utils/costCalculator');

test('local Ollama models have zero API cost', () => {
  const cost = calculateApiCost('llama3.2:3b', { inputTokens: 10, outputTokens: 20, usageAvailable: true });
  assert.equal(cost.amount, 0);
  assert.equal(cost.provider, 'ollama-local');
});

test('configured pricing is applied per 1M tokens; unknown usage gives null', () => {
  MODEL_PRICING['test-model'] = { provider: 'test', inputPricePer1M: 100, outputPricePer1M: 200 };
  try {
    const cost = calculateApiCost('test-model', { inputTokens: 1_000_000, outputTokens: 500_000, usageAvailable: true });
    assert.equal(cost.amount, 200);
    assert.equal(calculateApiCost('test-model', { usageAvailable: false }).amount, null);
  } finally {
    delete MODEL_PRICING['test-model'];
  }
});
