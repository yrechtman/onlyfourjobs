// The loop: score dev, a reviewer from another model family reads the misses and edits the prompt, keep only improvements.
const fs = require("fs");
const { chat, spent } = require("./llm.cjs");
const { build } = require("./cases.cjs");
const { revision } = require("./sim.cjs");
const { run, metrics, input, jobs } = require("./score.cjs");
const SCORER = process.argv[2] || "openai/gpt-4.1-nano";
const REVIEWER = process.argv[3] || "anthropic/claude-opus-5.5";
const ROUNDS = +(process.argv[4] || 8);
const RUN = SCORER.replace("/", "_") + "-" + (process.env.GH_INPUT || "checklist");
const log = (o) => { fs.appendFileSync("data/tune-log.jsonl", JSON.stringify({ t: new Date().toISOString(), revision, scorer: SCORER, reviewer: REVIEWER, run: RUN, ...o }) + "\n"); console.log(JSON.stringify({ revision, ...o })); };
const reviewerSystem = `You improve a scoring prompt for a startup personality quiz. A cheap model uses the prompt to combine quiz scores with a summary of someone's public GitHub work into four job scores. Code breaks ties in quiz order and calls a flat, strong result Smooth. A quiz with every raw score at least 4 and a range of at most 7 is Smooth and may move. For other quizzes with a raw lead of at least 4, the leader must stay uniquely first and the result cannot become Smooth.
Labels come from the person's GitHub bio (for example "developer advocate" means hot, "SRE" means sre, "CTO" or "engineering manager" means adult, "indie hacker" means slop). They are noisy. The quiz runs are simulated for the labeled job, so the quiz is usually right but sometimes close or wrong.
Goal: beat the quiz alone. Fix cases where the quiz was wrong and GitHub could have told us, without breaking cases where the quiz was right.
Make ONE focused change per round: a rule, a threshold, a reweighting, or clarifying how to read a signal. Don't reference specific cases, handles or projects. Don't overfit to one example. Keep the prompt under 2800 characters and keep the exact output format line.
Return JSON: {"diagnosis":"what pattern causes the misses","change":"the one change you made","prompt":"the full new prompt"}`;
function brief(r) {
  return { label: r.c.label, quiz_verdict: r.c.quiz.id, failure: r.failure, input: JSON.parse(input(r.c, true)), output: r.out, predicted: r.pred };
}
// Compare the same dev cases by counts. One miss out of 49 already costs
// more than two percentage points, even though it rounds to 2%.
function improves(best, next) {
  return next.n === best.n && next.hits >= best.hits + 2 &&
    next.errors <= best.errors &&
    jobs.every((j) => {
      const before = best.counts[j], after = next.counts[j];
      return before.n === after.n && (before.hits - after.hits) * 100 <= 2 * before.n;
    });
}

async function heldOut(prompt, cases, score = run) {
  const test = cases.filter((c) => c.split === "test");
  return metrics(await score(prompt, SCORER, test, { tag: "test" }));
}

async function main() {
  const cases = build();
  fs.mkdirSync("prompts/" + RUN, { recursive: true });
  const dev = cases.filter((c) => c.split === "dev");
  let prompt = fs.readFileSync("prompts/v0.txt", "utf8");
  const tried = new Set([prompt.trim()]);
  let rows = await run(prompt, SCORER, dev, { tag: "tune-dev" });
  let best = metrics(rows);
  log({ round: 0, accepted: true, dev: best, spent: +spent().toFixed(3) });
  let rejects = 0, version = 0;
  for (let round = 1; round <= ROUNDS && rejects < 3; round++) {
    const misses = rows.filter((r) => r.pred !== r.c.label);
    const harms = misses.filter((r) => r.c.quiz.id === r.c.label);
    const others = misses.filter((r) => r.c.quiz.id !== r.c.label);
    const helps = rows.filter((r) => r.c.quiz.id !== r.c.label && r.pred === r.c.label);
    const pickN = (xs, n) => xs.slice().sort(() => 0.5 - Math.random()).slice(0, n);
    const review = { current_prompt: prompt, dev_metrics: { accuracy: best.acc, quiz_alone_accuracy: best.quizAcc, helped: best.helped, harmed: best.harmed, recall_by_label: best.recall, confusion_label_to_predicted: best.conf },
      misses_quiz_was_right_but_we_broke_it: pickN(harms, 8).map(brief), misses_quiz_was_wrong_and_we_failed_to_fix: pickN(others, 12).map(brief), wins_where_github_fixed_the_quiz: pickN(helps, 4).map(brief) };
    let rv;
    try { rv = await chat(REVIEWER, reviewerSystem, JSON.stringify(review), { tag: "review", max: 4000, temperature: 0.3 }); }
    catch (e) {
      log({ round, error: e.name, why: "review failed, holdout untouched" });
      throw e;
    }
    if (typeof rv?.prompt !== "string" || !/"slop":n/.test(rv.prompt.replace(/\s/g, ""))) { log({ round, accepted: false, why: "bad prompt format", change: rv?.change }); rejects++; continue; }
    if (tried.has(rv.prompt.trim())) {
      log({ round, accepted: false, why: "unchanged or repeated prompt" });
      rejects++;
      continue;
    }
    tried.add(rv.prompt.trim());
    const newRows = await run(rv.prompt, SCORER, dev, { tag: "tune-dev" });
    const m = metrics(newRows);
    const better = improves(best, m);
    if (better) { version++; prompt = rv.prompt; rows = newRows; best = m; rejects = 0; fs.writeFileSync(`prompts/${RUN}/v${version}.txt`, prompt); }
    else rejects++;
    log({ round, accepted: better, version, diagnosis: rv.diagnosis, change: rv.change, dev: m, spent: +spent().toFixed(3) });
  }
  fs.writeFileSync(`prompts/${RUN}/best.txt`, prompt);
  // Only the frozen winner sees the holdout. Its paired quiz score is the baseline.
  const result = await heldOut(prompt, cases);
  log({ final: true, version, test_best: result, spent: +spent().toFixed(3) });
}
if (require.main === module) main();
module.exports = { improves, heldOut };
