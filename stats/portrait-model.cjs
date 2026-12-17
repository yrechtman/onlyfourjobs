const { input } = require("../prototype/portrait.js");
const prompt = require("./portrait-prompt.cjs");
const reviewPrompt = require("./portrait-review.cjs");
const schema = {
  type: "object", additionalProperties: false, required: ["detail", "setup", "punchline"],
  properties: { detail: { type: "string" }, setup: { type: "string" }, punchline: { type: "string" } },
};
function check(sent, result) {
  const lines = [result?.setup, result?.punchline];
  if (!lines.every(s => typeof s === "string" && s.trim().length >= 3 && s.length <= 34 &&
      /^[a-z ,'’?!.-]+$/i.test(s) && !/\w\.\w/.test(s))) return null;
  const copy = lines.join(" ").toLowerCase();
  if (copy.split(/\s+/).length > 14 || !/\byou(r|rs)?\b/.test(copy) ||
      /\b(?:github|twitter|prompt|instructions?|https?|www|username|system message)\b/.test(copy)) return null;
  // Require a verbatim phrase from one observation. It stays server-side.
  // Match whole words so e.g. "train" cannot be supported by "training".
  if (typeof result.detail !== "string") return null;
  const words = s => s.toLowerCase().match(/[a-z0-9]+/g) || [];
  const detail = words(result.detail);
  if (detail.length < 3 || detail.length > 10) return null;
  const passage = " " + detail.join(" ") + " ";
  if (![sent.github, ...(sent.x || [])].some(s =>
    s && (" " + words(s).join(" ") + " ").includes(passage))) return null;
  const skip = /^(?:your|yours|they|their|them|this|that|with|from|when|have|what|into|about|work|just|more|than|some|post|posts|make|made|added|wrote|asked|using|every|like|only|first|other|then|before|after|over|even|instead|also|would|should|could|built|shipped|tested|fixed|created|updated|project|projects|feature|features|things|stuff|always|never|people|someone|something|describe|suggest|discuss|github|twitter|slop|adult|smooth|were|will|while|there|because|still|these|those|each|both|through|under|does|doing)$/;
  const joke = new Set(words(copy));
  if (!detail.some(w => w.length >= 4 && !skip.test(w) && joke.has(w))) return null;
  return lines.map(s => s.trim().toLowerCase());
}
const writer = {
  model: "google/gemini-3.8-flash", max_tokens: 680, reasoning_effort: "minimal",
};
const reviewer = {
  model: "google/gemini-3.1-flash-lite", max_tokens: 180, reasoning_effort: "minimal", temperature: 0,
};
const reviewSchema = {
  type: "object", additionalProperties: false, required: ["problem", "keep"],
  properties: { problem: { type: "string" }, keep: { type: "boolean" } },
};
async function analyze(sent, token, fetcher = fetch) {
  // Both stages share a deadline. A review can veto, never rewrite or retry.
  const signal = AbortSignal.timeout(8000);
  async function ask(settings, system, payload, name, shape) {
    const response = await fetcher("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST", signal,
      headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify({
        ...settings, store: false,
        providerOptions: { gateway: { zeroDataRetention: true } },
        messages: [{ role: "system", content: system }, { role: "user", content: JSON.stringify(payload) }],
        response_format: { type: "json_schema", json_schema: { name, strict: true, schema: shape } },
      }),
    });
    if (!response.ok) throw new Error("gateway_" + response.status);
    const data = await response.json();
    try {
      return JSON.parse(data.choices?.[0]?.message?.content);
    } catch {
      return null;
    }
  }
  const lines = check(sent, await ask(writer, prompt, sent, "portrait", schema));
  if (!lines) return null;
  const verdict = await ask(reviewer, reviewPrompt,
    { ...sent, caption: lines.join(" ") }, "review", reviewSchema);
  return verdict?.keep === true && typeof verdict.problem === "string" ? lines : null;
}
module.exports = { input, analyze, check };
