/**
 * Aggregated usage statistics, calculated in MongoDB from the request logs.
 */
const RequestLog = require('../models/RequestLog');
const config = require('../config/env');
const { assertDb } = require('./logService');

async function getUsageStats() {
  assertDb();

  const [stats] = await RequestLog.aggregate([
    {
      $group: {
        _id: null,
        totalRequests: { $sum: 1 },
        successfulRequests: { $sum: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] } },
        failedRequests: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
        // Successful requests where Ollama did not report token usage
        usageUnavailableRequests: {
          $sum: { $cond: [{ $and: [{ $eq: ['$status', 'success'] }, { $ne: ['$usageAvailable', true] }] }, 1, 0] },
        },
        // $sum ignores null values, so missing usage is not counted as 0 tokens
        totalInputTokens: { $sum: '$inputTokens' },
        totalOutputTokens: { $sum: '$outputTokens' },
        totalTokens: { $sum: '$totalTokens' },
        totalEstimatedCost: { $sum: '$estimatedCost' },
        totalInfraCost: { $sum: '$infraCostEstimate' },
        infraCostRequests: { $sum: { $cond: [{ $ne: ['$infraCostEstimate', null] }, 1, 0] } },
        // Average over successful requests only (failed ones may end early and skew the number)
        avgResponseTimeMs: { $avg: { $cond: [{ $eq: ['$status', 'success'] }, '$responseTimeMs', null] } },
        totalModelExecutionNs: { $sum: '$ollamaMetrics.totalDuration' },
      },
    },
  ]);

  const s = stats || {};
  return {
    totalRequests: s.totalRequests || 0,
    successfulRequests: s.successfulRequests || 0,
    failedRequests: s.failedRequests || 0,
    usageUnavailableRequests: s.usageUnavailableRequests || 0,
    totalInputTokens: s.totalInputTokens || 0,
    totalOutputTokens: s.totalOutputTokens || 0,
    totalTokens: s.totalTokens || 0,
    totalEstimatedCost: s.totalEstimatedCost || 0,
    averageResponseTimeMs: s.avgResponseTimeMs == null ? null : Math.round(s.avgResponseTimeMs),
    totalModelExecutionMs: Math.round((s.totalModelExecutionNs || 0) / 1e6),
    infrastructure: {
      configured: config.cost.infraCostPerHour !== null,
      costPerHour: config.cost.infraCostPerHour,
      totalEstimate: s.infraCostRequests ? s.totalInfraCost : null,
    },
    currency: config.cost.currency,
  };
}

module.exports = { getUsageStats };
