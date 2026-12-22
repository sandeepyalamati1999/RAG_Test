const config = require('../config/env');
const { getPricingForModel } = require('../config/pricing');

function round(value, digits = 6) {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

/**
 * Direct API cost, from the pricing table in config/pricing.js.
 * Local Ollama models cost 0. For a priced model without usage data the cost is
 * unknown, so it returns null instead of guessing.
 */
function calculateApiCost(modelName, usage) {
  const pricing = getPricingForModel(modelName);
  const isFree = pricing.inputPricePer1M === 0 && pricing.outputPricePer1M === 0;

  if (isFree) {
    return { amount: 0, provider: pricing.provider };
  }
  if (!usage || !usage.usageAvailable) {
    return { amount: null, provider: pricing.provider };
  }
  const amount =
    (usage.inputTokens / 1e6) * pricing.inputPricePer1M +
    (usage.outputTokens / 1e6) * pricing.outputPricePer1M;
  return { amount: round(amount), provider: pricing.provider };
}

/**
 * Optional local infrastructure estimate = model execution hours * INFRA_COST_PER_HOUR.
 * Returns null when no hourly rate is configured or no duration is known.
 */
function calculateInfraCost(executionMs) {
  const rate = config.cost.infraCostPerHour;
  if (rate === null || executionMs === null || executionMs === undefined) return null;
  return round((executionMs / 3600000) * rate);
}

module.exports = { calculateApiCost, calculateInfraCost };
