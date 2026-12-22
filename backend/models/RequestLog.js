const mongoose = require('mongoose');

/**
 * One document per AI generation request (successful or failed).
 * Token fields are `null` (not 0) when Ollama did not return usage metadata.
 * Only the prompt, response and metrics are stored - never API keys or other secrets.
 */
const requestLogSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true, unique: true, index: true },
    modelName: { type: String, required: true, index: true },
    prompt: { type: String, required: true },
    response: { type: String, default: null },

    // Token usage (from Ollama metadata: prompt_eval_count / eval_count)
    inputTokens: { type: Number, default: null },
    outputTokens: { type: Number, default: null },
    totalTokens: { type: Number, default: null },
    usageAvailable: { type: Boolean, default: false },

    // Wall-clock time measured by the backend, in milliseconds
    responseTimeMs: { type: Number, default: null },
    // Streaming only: time until the first piece of text arrived
    timeToFirstTokenMs: { type: Number, default: null },
    streamed: { type: Boolean, default: false },

    // Raw Ollama timing metadata, in nanoseconds (as returned by Ollama)
    ollamaMetrics: {
      totalDuration: { type: Number, default: null },
      loadDuration: { type: Number, default: null },
      promptEvalDuration: { type: Number, default: null },
      evalDuration: { type: Number, default: null },
    },

    // Cost tracking: direct API cost and optional local infrastructure estimate are kept separate
    estimatedCost: { type: Number, default: null }, // direct API cost
    infraCostEstimate: { type: Number, default: null }, // optional, based on INFRA_COST_PER_HOUR
    currency: { type: String, default: 'INR' },
    pricingProvider: { type: String, default: null },

    status: { type: String, enum: ['success', 'failed'], required: true, index: true },
    errorCode: { type: String, default: null },
    errorMessage: { type: String, default: null },
  },
  { timestamps: true } // adds createdAt / updatedAt
);

requestLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('RequestLog', requestLogSchema);
