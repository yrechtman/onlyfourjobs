// Paid, opt-in, synthetic only. Runs the same validation, reviewer and deadline as the web quiz.
const { getVercelOidcToken } = require("@vercel/functions/oidc");
const { select } = require("../../prototype/portrait.js");
const { analyze } = require("../portrait-model.cjs");
const cases = require("./cases.cjs");
async function run(split) {
  if (!Object.hasOwn(cases, split)) throw Error("Choose dev, holdout or fresh.");
  const token = process.env.AI_GATEWAY_API_KEY || await getVercelOidcToken();
  const pending = cases[split].entries();
  async function worker() {
    for (const [i, c] of pending) {
      // The fixtures isolate writing quality, so assume matching source labels.
      // Apply the live browser filter before any data goes to the gateway.
      const facts = [
        ...(c.github ? [{ source: "GitHub", role: c.job, text: c.github }] : []),
        ...(c.x || []).map(text => ({ source: "X", role: c.job, text })),
      ];
      const sent = select(c.job, facts, []);
      if (!sent) {
        console.log(JSON.stringify({ i, stage: "input", lines: null, cost: 0 }));
        continue;
      }
      let stage = "writer", cost = 0;
      const start = Date.now();
      try {
        const lines = await analyze(sent, token, async (url, opts) => {
          stage = JSON.parse(opts.body).response_format.json_schema.name;
          const res = await fetch(url, opts);
          if (res.ok) cost += Number((await res.clone().json()).usage?.cost || 0);
          return res;
        });
        console.log(JSON.stringify({ i, job: c.job, stage, lines, cost, ms: Date.now() - start }));
      } catch (err) {
        console.log(JSON.stringify({ i, stage, error: err.name, cost, ms: Date.now() - start }));
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
}
run(process.argv[2]).catch(err => { console.error(err.message); process.exitCode = 1; });
