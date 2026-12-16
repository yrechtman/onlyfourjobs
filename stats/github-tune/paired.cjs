// From the repo root, validate an anonymous holdout without spending anything:
//   node stats/github-tune/paired.cjs stats/github-tune/data/holdout.json
// Append --paid only for a frozen run. It sends derived features to the model
// gateway (nine calls per person), never to player endpoints. No collection.
// Each JSON row is {label, github, x}. Use the two "read" objects from the
// profile contract. No handles, raw examples, IDs or quiz answers. Freeze row
// order before testing. Each row gets three deterministic runs in all four arms.
const fs = require("node:fs");
const { createHash } = require("node:crypto");
const game = require("../../prototype/game.js");
const profile = require("../profile-model.cjs");
const { quizRun } = require("./cases.cjs");
const { meteredFetch } = require("./llm.cjs");
const { metrics } = require("./score.cjs");
const { revision } = require("./sim.cjs");

function prepare(rows) {
  if (!Array.isArray(rows) || !rows.length) throw Error("Expected a nonempty holdout array");
  const skipped = { state: "skipped" };
  return rows.flatMap((row, i) => {
    const { label, github, x } = row || {};
    if (!profile.jobs.includes(label) || Object.keys(row).length !== 3 ||
        github?.state !== "read" || x?.state !== "read")
      throw Error("Expected only label and two read sources at row " + (i + 1));
    return [0.3, 0.3, 0.5].map((bias, j) => {
      const quiz = quizRun(label, bias, (i + 1) * 7919 + (j + 1) * 104729);
      const input = (github, x) =>
        profile.input({ version: profile.version, quiz: quiz.scores, github, x });
      const arms = { github: input(github, skipped), x: input(skipped, x), both: input(github, x) };
      if (Object.values(arms).some((body) => !body) ||
          x.features.counts.total < 5 || x.features.counts.total > 25)
        throw Error("Invalid derived features at row " + (i + 1));
      return { label, quiz, bias, arms };
    });
  });
}

function summary(rows) {
  const lost = rows.filter(({ c, pred }) => c.quiz.id === c.label && pred !== c.label);
  const losses = Object.fromEntries(profile.jobs.map((job) =>
    [job, lost.filter(({ c }) => c.label === job).length]));
  return { ...metrics(rows), losses };
}

async function evaluate(rows, gateway) {
  // Validate the entire fixture before the first call. Never log individual cases.
  const cases = prepare(rows);
  const result = {
    revision, model: profile.model, version: profile.version,
    fixtureHash: createHash("sha256").update(JSON.stringify(rows)).digest("hex"),
    scorerHash: createHash("sha256").update(fs.readFileSync(require.resolve("../profile-model.cjs"))).digest("hex"),
    promptHash: createHash("sha256").update(profile.prompt).digest("hex"),
    profiles: rows.length, plannedCalls: cases.length * 3,
    quiz: summary(cases.map((c) => ({ c, pred: c.quiz.id }))),
  };
  if (!gateway) return result;
  if (!gateway.token || typeof gateway.request !== "function")
    throw Error("Explicit gateway credentials and transport required");
  for (const arm of ["github", "x", "both"]) {
    const predictions = [];
    for (const c of cases) {
      let out, failure;
      try {
        out = await profile.analyze(c.arms[arm], gateway.token, gateway.request);
        if (!out) failure = "invalid";
      } catch (e) {
        if (e.message === "BUDGET") throw e;
        failure = "request";
      }
      const pred = failure ? c.quiz.id : game.result(c.quiz.answers, c.quiz.signals, out.combined).id;
      predictions.push({ c, pred, failure });
    }
    result[arm] = summary(predictions);
  }
  return result;
}

if (require.main === module) {
  const [, , file, flag, ...extra] = process.argv;
  if (!file || (flag && flag !== "--paid") || extra.length)
    throw Error("Usage: node paired.cjs holdout.json [--paid]");
  let rows;
  try { rows = JSON.parse(fs.readFileSync(file, "utf8")); }
  catch { throw Error("Cannot read holdout JSON"); }
  const gateway = flag ? { request: meteredFetch, token: process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN } : null;
  evaluate(rows, gateway).then((report) => console.log(JSON.stringify(report, null, 2)));
}
module.exports = { evaluate };
