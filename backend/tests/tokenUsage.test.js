const test = require('node:test');
const assert = require('node:assert/strict');
const { extractUsage, extractMetrics, nsToMs } = require('../utils/tokenUsage');

test('extracts real token counts and sums total', () => {
  const usage = extractUsage({ prompt_eval_count: 31, eval_count: 120 });
  assert.deepEqual(usage, { inputTokens: 31, outputTokens: 120, totalTokens: 151, usageAvailable: true });
});

test('missing usage metadata is null, never zero', () => {
  const usage = extractUsage({ eval_count: 50 });
  assert.equal(usage.inputTokens, null);
  assert.equal(usage.outputTokens, 50);
  assert.equal(usage.totalTokens, null);
  assert.equal(usage.usageAvailable, false);
  assert.equal(extractUsage({}).usageAvailable, false);
});

test('extracts Ollama durations and converts ns to ms', () => {
  const m = extractMetrics({ total_duration: 2_500_000_000, load_duration: 1_000_000, eval_duration: 5 });
  assert.equal(m.totalDuration, 2_500_000_000);
  assert.equal(m.promptEvalDuration, null);
  assert.equal(nsToMs(m.totalDuration), 2500);
  assert.equal(nsToMs(null), null);
});
