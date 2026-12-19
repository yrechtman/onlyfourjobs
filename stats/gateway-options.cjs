// The quiz runs short, schema-constrained calls with fixed deadlines. Luna's
// default reasoning would share the output budget with the visible JSON.
const luna = "openai/gpt-6-luna";

function chatOptions(model, limit, temperature) {
  if (model !== luna) return { model, max_tokens: limit, temperature };
  return {
    model,
    temperature,
    reasoning_effort: "none",
    max_completion_tokens: limit,
    store: false,
    providerOptions: {
      gateway: { zeroDataRetention: true },
      openai: { reasoningEffort: "none", store: false },
    },
  };
}

module.exports = { luna, chatOptions };
