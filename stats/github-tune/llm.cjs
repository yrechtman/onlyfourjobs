// AI Gateway client. Every call is costed into data/costs.jsonl with a hard budget stop.
const fs = require("fs");
const { chatOptions } = require("../gateway-options.cjs");
const BUDGET = 12;
const ledger = __dirname + "/data/costs.jsonl";
function spent() {
  if (!fs.existsSync(ledger)) return 0;
  return fs.readFileSync(ledger, "utf8").split("\n").filter(Boolean).reduce((s, l) => s + (JSON.parse(l).cost || 0), 0);
}
async function chat(model, system, user, { tag = "", json = true, temperature = 0, max = 1200 } = {}) {
  if (spent() > BUDGET) throw new Error("BUDGET");
  const body = { ...chatOptions(model, max, temperature), messages: [{ role: "system", content: system }, { role: "user", content: user }] };
  if (json) body.response_format = { type: "json_object" };
  for (let tries = 0; tries < 3; tries++) {
    try {
      const res = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || "") },
        body: JSON.stringify(body), signal: AbortSignal.timeout(180000),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(res.status + " " + JSON.stringify(d).slice(0, 200));
      fs.appendFileSync(ledger, JSON.stringify({ model, tag, cost: d.usage?.cost || 0, in: d.usage?.prompt_tokens, out: d.usage?.completion_tokens }) + "\n");
      const text = d.choices?.[0]?.message?.content || "";
      if (!json) return text;
      const m = text.match(/\{[\s\S]*\}/);
      return JSON.parse(m ? m[0] : text);
    } catch (e) {
      if (tries === 2) throw e;
      await new Promise((r) => setTimeout(r, 3000 * (tries + 1)));
    }
  }
}
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k], k); } catch (e) { if (e.message === "BUDGET") throw e; out[k] = { error: e.message }; } } }));
  return out;
}
module.exports = { chat, pool, spent };
