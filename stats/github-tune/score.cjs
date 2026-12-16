// Stage 2: one scoring call combines the quiz and GitHub. Code, not the model, picks the type.
const { chat, pool } = require("./llm.cjs");
const jobs = ["slop", "sre", "adult", "hot"];
function input(c, withQuiz) {
  const o = {};
  if (withQuiz) o.quiz = { raw_scores: c.quiz.scores, note: "Raw quiz points. Higher is stronger. Can be negative." };
  o.github = process.env.GH_INPUT === "raw" ? { state: "active", counts: c.raw.counts, items: c.raw.items, repos: c.raw.repos } : c.github;
  return JSON.stringify(o);
}
function decide(out, c, withQuiz) {
  const s = jobs.map((j) => [j, Number.isFinite(+out?.[j]) ? +out[j] : -1]);
  const best = Math.max(...s.map((x) => x[1]));
  if (best < 0) return withQuiz ? c.quiz.leader : null;
  const tied = s.filter((x) => x[1] === best).map((x) => x[0]);
  if (tied.length === 1) return tied[0];
  return withQuiz ? c.quiz.order.find((j) => tied.includes(j)) : tied[0];
}
async function run(prompt, model, cases, { withQuiz = true, tag = "score", n = 8 } = {}) {
  const outs = await pool(cases, n, (c) => chat(model, prompt, input(c, withQuiz), { tag, max: 400 }));
  return cases.map((c, i) => ({ c, out: outs[i], pred: decide(outs[i], c, withQuiz) }));
}
function metrics(rows) {
  const n = rows.length, acc = rows.filter((r) => r.pred === r.c.label).length / n;
  const quizAcc = rows.filter((r) => r.c.quiz.leader === r.c.label).length / n;
  const recall = {}, conf = {};
  for (const j of jobs) { const rs = rows.filter((r) => r.c.label === j); recall[j] = rs.length ? +(rs.filter((r) => r.pred === j).length / rs.length).toFixed(2) : null; conf[j] = Object.fromEntries(jobs.map((k) => [k, rs.filter((r) => r.pred === k).length])); }
  const helped = rows.filter((r) => r.c.quiz.leader !== r.c.label && r.pred === r.c.label).length;
  const harmed = rows.filter((r) => r.c.quiz.leader === r.c.label && r.pred !== r.c.label).length;
  const flipped = rows.filter((r) => r.pred !== r.c.quiz.leader).length;
  const errors = rows.filter((r) => r.out?.error).length;
  const byBias = {};
  for (const b of [0.3, 0.5]) { const rs = rows.filter((r) => r.c.bias === b); if (rs.length) byBias[b] = { acc: +(rs.filter((r) => r.pred === r.c.label).length / rs.length).toFixed(3), quiz: +(rs.filter((r) => r.c.quiz.leader === r.c.label).length / rs.length).toFixed(3) }; }
  return { n, acc: +acc.toFixed(3), quizAcc: +quizAcc.toFixed(3), helped, harmed, flipped, errors, recall, conf, byBias };
}
module.exports = { run, metrics, input, jobs };
