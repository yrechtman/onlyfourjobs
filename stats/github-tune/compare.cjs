// Before tuning: is there signal in GitHub, and which cheap scorer starts best?
const fs = require("fs");
const { chat, pool, spent } = require("./llm.cjs");
const { build } = require("./cases.cjs");
const { run, metrics, jobs } = require("./score.cjs");
const { luna } = require("../gateway-options.cjs");
const SCORERS = [luna, "google/gemini-2.5-flash-lite", "anthropic/claude-haiku-4.5", "deepseek/deepseek-v4-flash"];
const CEILING = "anthropic/claude-opus-5.5";
const v0 = fs.readFileSync("prompts/v0.txt", "utf8");
const ceilingPrompt = `You see someone's public GitHub work from the last 90 days: commit, PR and issue titles with numbered projects, descriptions of their own repos, and activity counts. Guess which of four working styles fits them best:
- slop: ships fast, prototypes, demos, many new projects
- sre: reliability, infra, tests, CI, security, making things repeatable
- adult: judgment, reviews, scoping, leading engineers, policy
- hot: the interface layer: docs, community, talks, developer relations, integrations, customers
Return JSON only: {"slop":n,"sre":n,"adult":n,"hot":n} with integers 0-10.`;
(async () => {
  const cases = build();
  const dev = cases.filter((c) => c.split === "dev");
  const onePer = [...new Map(cases.map((c) => [c.login, c])).values()];
  const devOne = onePer.filter((c) => c.split === "dev");
  const report = { profiles: onePer.length, dev_cases: dev.length, labels: Object.fromEntries(jobs.map((j) => [j, onePer.filter((c) => c.label === j).length])) };
  // 1. Signal check: large model, GitHub only, raw titles.
  const outs = await pool(onePer, 6, (c) => chat(CEILING, ceilingPrompt, JSON.stringify({ items: c.raw.items, repos: c.raw.repos, counts: c.raw.counts }), { tag: "ceiling", max: 200 }));
  const ceilRows = onePer.map((c, i) => { const o = outs[i] || {}; const best = Math.max(...jobs.map((j) => +o[j] || 0)); return { c, pred: jobs.find((j) => (+o[j] || 0) === best && best > 0) || null }; });
  report.ceiling_github_only = { model: CEILING, acc: +(ceilRows.filter((r) => r.pred === r.c.label).length / ceilRows.length).toFixed(3), chance: 0.25,
    conf: Object.fromEntries(jobs.map((j) => [j, Object.fromEntries(jobs.map((k) => [k, ceilRows.filter((r) => r.c.label === j && r.pred === k).length]))])) };
  console.log(JSON.stringify(report.ceiling_github_only));
  // 2. Each cheap scorer: GitHub only (from checklist), then quiz + GitHub.
  report.scorers = {};
  for (const m of SCORERS) {
    const go = metrics(await run(v0, m, devOne, { withQuiz: false, tag: "cmp-ghonly" }));
    const both = metrics(await run(v0, m, dev, { tag: "cmp-both" }));
    report.scorers[m] = { github_only_acc: go.acc, github_only_conf: go.conf, quiz_plus_github: both };
    console.log(m, "github-only", go.acc, "| quiz+gh", both.acc, "vs quiz", both.quizAcc, "helped", both.helped, "harmed", both.harmed, both.byBias);
  }
  report.spent = +spent().toFixed(3);
  fs.writeFileSync("data/compare.json", JSON.stringify(report, null, 1));
  console.log("spent", report.spent);
})();
