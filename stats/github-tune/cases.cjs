// Pair each labeled profile with simulated quiz runs for its label. Split by profile, not by case.
const fs = require("fs");
const { play } = require("./sim.cjs");
const { features } = require("./features.cjs");
const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
// Preserve the true verdict (including Smooth) and local replay context.
// The model request receives only the raw scores.
function quizRun(label, bias, seed) {
  const q = play(label, bias, seed);
  return { id: q.quiz, scores: q.points, order: q.order, answers: q.answers, signals: q.signals };
}
function build() {
  const profiles = fs.readFileSync(__dirname + "/data/profiles.jsonl", "utf8").split("\n").filter(Boolean).map(JSON.parse).filter((p) => p.state === "active");
  const extract = JSON.parse(fs.readFileSync(__dirname + "/data/extract.json"));
  const byLabel = {};
  for (const p of profiles) if (extract[p.login]) (byLabel[p.label] ||= []).push(p);
  const split = {};
  for (const ps of Object.values(byLabel)) { ps.sort((a, b) => hash(a.login) - hash(b.login)); ps.forEach((p, i) => (split[p.login] = i % 3 === 2 ? "test" : "dev")); }
  const cases = [];
  for (const ps of Object.values(byLabel)) for (const p of ps) {
    const f = features(p), x = extract[p.login];
    const { summary, ...rubric } = x;
    const github = { state: "active", counts: f.counts, rubric, summary };
    [[0.3, 1], [0.3, 2], [0.5, 3]].forEach(([bias, k]) => {
      const q = play(p.label, bias, hash(p.login) + k * 104729);
      cases.push({ id: p.login + "#" + k, login: p.login, label: p.label, split: split[p.login], bias, quiz: { scores: q.points, leader: q.order[0], order: q.order }, github, raw: f });
    });
  }
  return cases;
}
module.exports = { build, quizRun };
if (require.main === module) { const c = build(); const n = {}; c.forEach((x) => (n[x.split + ":" + x.label] = (n[x.split + ":" + x.label] || 0) + 1)); console.log(c.length, n); }
