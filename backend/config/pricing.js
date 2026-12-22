/**
 * Model pricing configuration.
 *
 * Local Ollama models have NO per-token API charge, so their direct API cost is always 0.
 *
 * If you later switch to a paid cloud LLM provider, add an entry here using the
 * provider's OFFICIAL published prices (do not guess). Prices are per 1 million tokens,
 * expressed in the currency set by COST_CURRENCY in .env.
 *
 * Example shape (values intentionally omitted):
 *
 *   'provider-model-name': {
 *     provider: 'some-cloud-provider',
 *     inputPricePer1M: <number from provider price list>,
 *     outputPricePer1M: <number from provider price list>,
 *   },
 */
const MODEL_PRICING = {
  // Intentionally empty: all models currently used are local Ollama models.
};

// Pricing applied to any model served by the local Ollama instance.
const LOCAL_MODEL_PRICING = {
  provider: 'ollama-local',
  inputPricePer1M: 0,
  outputPricePer1M: 0,
};

function getPricingForModel(modelName) {
  return MODEL_PRICING[modelName] || LOCAL_MODEL_PRICING;
}

module.exports = { MODEL_PRICING, LOCAL_MODEL_PRICING, getPricingForModel };
