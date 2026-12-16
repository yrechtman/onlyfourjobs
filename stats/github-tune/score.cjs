// Stage 2: the scorer proposes four scores. Replay the same quiz to resolve the verdict.
const game = require("../../prototype/game.js");
const { chat, pool } = require("./llm.cjs");
const jobs = ["slop", "sre", "adult", "hot"];
function input(c, withQuiz) {
  const o = {};
  if (withQuiz) o.quiz = { raw_scores: c.quiz.scores, note: "Raw quiz points. Higher is stronger. Can be negative." };
  o.github = process.env.GH_INPUT === "raw" ? { state: "active", counts: c.raw.counts, items: c.raw.items, repos: c.raw.repos } : c.github;
  return JSON.stringify(o);
}

function grade(c, out, withQuiz = true) {
  const q = c.quiz;
  const fallback = (failure) => ({ c, out, pred: withQuiz ? q.id : null, failure });
  if (out?.error) return fallback("request");
  if (!out || typeof out !== "object" || Array.isArray(out) ||
      !jobs.every((j) => Object.hasOwn(out, j) && Number.isInteger(out[j]) && out[j] >= 0 && out[j] <= 10) ||
      Object.keys(out).some((k) => !jobs.includes(k) && k !== "reason") ||
      ("reason" in out && (typeof out.reason !== "string" || !out.reason.trim())))
    return fallback("invalid");

  const scores = Object.fromEntries(jobs.map((j) => [j, out[j]]));
  const top = Math.max(...Object.values(scores));
  const winners = jobs.filter((j) => scores[j] === top);
  // A GitHub-only diagnostic has no quiz to break ties or supply a fallback.
  if (!withQuiz) return { c, out, pred: winners.length === 1 ? winners[0] : null };

  const { id } = game.result(q.answers, q.signals, scores);
  const [leader, second] = q.order;
  // Independently flag a model that broke the clear-lead rule, even if the
  // quiz tie-break would mask a shared first place.
  if (q.scores[leader] - q.scores[second] >= 4 && (id !== leader || winners.length !== 1))
    return fallback("lead");
  return { c, out, pred: id };
}

async function run(prompt, model, cases, { withQuiz = true, tag = "score", n = 8, ask = chat } = {}) {
  const outs = await pool(cases, n, (c) => ask(model, prompt, input(c, withQuiz), { tag, max: 400 }));
  return cases.map((c, i) => grade(c, outs[i], withQuiz));
}

function metrics(rows) {
  const n = rows.length;
  if (!n) throw Error("Empty evaluation split");
  const correct = (r) => r.pred === r.c.label;
  const baseline = (r) => r.c.quiz.id === r.c.label;
  const hits = rows.filter(correct).length;
  const quizHits = rows.filter(baseline).length;
  const recall = {}, conf = {}, counts = {};
  for (const job of jobs) {
    const rs = rows.filter((r) => r.c.label === job);
    const hits = rs.filter(correct).length;
    counts[job] = { hits, n: rs.length };
    recall[job] = rs.length ? hits / rs.length : null;
    const outcome = (r) => r.pred ?? (r.failure ? "failed" : "abstain");
    conf[job] = Object.fromEntries([...jobs, "smooth", "abstain", "failed"].map((k) =>
      [k, rs.filter((r) => outcome(r) === k).length]));
  }
  const helped = rows.filter((r) => !baseline(r) && correct(r)).length;
  const harmed = rows.filter((r) => baseline(r) && !correct(r)).length;
  const flipped = rows.filter((r) => r.pred !== r.c.quiz.id).length;
  const smooth = rows.filter((r) => r.pred === "smooth").length;
  const quizSmooth = rows.filter((r) => r.c.quiz.id === "smooth").length;
  const failures = Object.fromEntries(["request", "invalid", "lead"].map((k) =>
    [k, rows.filter((r) => r.failure === k).length]));
  const errors = rows.filter((r) => r.failure).length;
  const byBias = {};
  for (const b of [0.3, 0.5]) {
    const rs = rows.filter((r) => r.c.bias === b);
    if (rs.length) byBias[b] = {
      acc: rs.filter(correct).length / rs.length,
      quiz: rs.filter(baseline).length / rs.length,
    };
  }
  return { n, hits, quizHits, acc: hits / n, quizAcc: quizHits / n, helped, harmed,
    flipped, smooth, quizSmooth, errors, failures, counts, recall, conf, byBias };
}
module.exports = { run, grade, metrics, input, jobs };
