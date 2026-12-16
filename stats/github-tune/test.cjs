const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const game = require("../../prototype/game.js");
const { quizRun } = require("./cases.cjs");
const { grade, metrics, run, input } = require("./score.cjs");
const { improves, heldOut } = require("./tune.cjs");
const { revision } = require("./sim.cjs");

function fixture(seed) {
  return { label: "hot", bias: 0.3, quiz: quizRun("hot", 0.3, seed), github: {}, raw: {} };
}
const hot = { hot: 10, slop: 3, sre: 1, adult: 0 };
const flat = { hot: 6, slop: 5, sre: 5, adult: 5 };

test("Smooth stays in the quiz baseline, flips, fallback and confusion matrix", () => {
  const c = fixture(29);
  assert.equal(c.quiz.order[0], "hot");
  assert.equal(c.quiz.id, "smooth");
  const payload = JSON.parse(input(c, true));
  assert.equal(payload.quiz.raw_scores.hot, 12);
  assert.doesNotMatch(JSON.stringify(payload), /smooth|answers|signals|order/);
  const m = metrics([grade(c, hot), grade(c, { hot: 99 }), grade(fixture(6), flat)]);
  assert.equal(m.quizHits, 1);
  assert.equal(m.hits, 1);
  assert.equal(m.byBias[0.3].quiz, 1 / 3);
  assert.equal(m.quizSmooth, 2);
  assert.equal(m.conf.hot.smooth, 2);
  assert.deepEqual([m.helped, m.harmed, m.flipped], [1, 1, 2]);
  assert.equal(m.errors, 1);
});

test("Bad scores never become a correction or borrow a GitHub-only answer", async () => {
  const c = fixture(3);
  const invalid = [
    null, [], {}, { hot: 99 }, { hot: 10 }, { ...hot, id: "hot" }, { ...hot, reason: 0 },
    ...["10", true, null, -1, 11, 2.5, Infinity, NaN].map((sre) => ({ ...hot, sre })),
  ];
  for (const reply of invalid) {
    assert.equal(grade(c, reply).pred, "smooth");
    assert.equal(grade(c, reply, false).pred, null);
  }
  const replies = [...invalid, new Error("offline")];
  const rows = await run("", "", replies.map(() => c), { ask: async () => {
    const out = replies.shift();
    if (out instanceof Error) throw out;
    return out;
  } });
  const m = metrics(rows);
  assert.deepEqual(m.failures, { request: 1, invalid: invalid.length, lead: 0 });
  assert.equal(m.errors, rows.length);
  assert.equal(m.helped, 0);
  assert.equal(m.flipped, 0);
});

test("Invalid JSON and wrapped objects are failures, distinct from a GitHub-only tie", async (t) => {
  const fs = require("node:fs");
  t.mock.method(fs, "existsSync", () => false);
  t.mock.method(fs, "appendFileSync", () => {});
  const answers = ["not JSON", JSON.stringify([hot]), JSON.stringify({ ...hot, slop: 10 })];
  t.mock.method(global, "fetch", async () =>
    Response.json({ choices: [{ message: { content: answers.shift() } }] }));
  const rows = await run("", "fixture", [fixture(3), fixture(6), fixture(15)], { withQuiz: false });
  const m = metrics(rows);
  assert.equal(m.failures.invalid, 2);
  assert.equal(m.conf.hot.failed, 2);
  assert.equal(m.conf.hot.abstain, 1);
});

test("Close scores use the game's full tie-break and combined Smooth thresholds", () => {
  const c = fixture(21);
  assert.equal(c.quiz.scores.hot - c.quiz.scores.sre, 3);
  for (const out of [flat, { ...hot, hot: 1, adult: 8, sre: 8 }, { ...flat, adult: 4 }]) {
    const expected = game.result(c.quiz.answers, c.quiz.signals, out);
    assert.equal(grade(c, out).pred, expected.id);
    assert.ok(!grade(c, out).failure);
  }
  assert.equal(grade(c, { ...hot, hot: 1, adult: 8, sre: 8 }).pred, "sre");
  assert.equal(grade(c, flat).pred, "smooth");
  assert.equal(grade(c, { ...flat, adult: 4 }).pred, "hot");
  assert.equal(grade(c, { ...hot, slop: 10 }, false).pred, null);
});

test("Four points protect a named quiz winner, while a Smooth quiz can move", () => {
  const clear = fixture(15), smooth = fixture(29);
  for (const c of [clear, smooth]) {
    const [a, b] = c.quiz.order;
    assert.equal(c.quiz.scores[a] - c.quiz.scores[b], 4);
    assert.equal(grade(c, hot).pred, "hot");
    assert.ok(!grade(c, hot).failure);
  }
  assert.equal(clear.quiz.id, "hot");
  assert.equal(smooth.quiz.id, "smooth");
  for (const out of [flat, { ...hot, slop: 10 }, { ...hot, hot: 0 }]) {
    assert.equal(grade(clear, out).pred, clear.quiz.id);
    assert.equal(grade(clear, out).failure, "lead");
    assert.ok(!grade(smooth, out).failure);
  }
  assert.equal(grade(smooth, { ...hot, hot: 0 }).pred, "slop");
});

test("Exact counts decide the two-hit gain and two-point per-job limit", () => {
  function sample(n, hits, loss) {
    const rows = Array.from({ length: 132 }, (_, i) => {
      const label = i < n ? "sre" : "hot";
      const correct = i < n - loss || (i >= n && i < hits + loss);
      return { c: { label, quiz: { id: label } }, pred: correct ? label : "adult" };
    });
    return metrics(rows);
  }
  for (const n of [49, 50]) {
    const best = sample(n, 90, 0);
    assert.equal(improves(best, sample(n, 91, 0)), false);
    assert.equal(improves(best, sample(n, 92, 0)), true);
    assert.equal(improves(best, sample(n, 92, 1)), n === 50);
    assert.equal(improves(best, { ...sample(n, 92, 0), errors: 1 }), false);
  }
});

test("Only the frozen prompt scores the holdout, once, paired with its own quiz", async () => {
  const cases = [{ ...fixture(3), split: "dev" }, { ...fixture(29), split: "test" }];
  let calls = 0;
  const result = await heldOut("unchanged", cases, async (prompt, model, test, options) => {
    calls++;
    assert.equal(prompt, "unchanged");
    assert.equal(options.tag, "test");
    assert.deepEqual(test, [cases[1]]);
    return test.map((c) => grade(c, hot));
  });
  assert.equal(calls, 1);
  assert.deepEqual([result.quizHits, result.hits], [0, 1]);
});

test("An unexpected quiz revision stops before any scoring call", () => {
  assert.match(revision.game, /^[a-f0-9]{64}$/);
  const result = spawnSync(process.execPath, [require.resolve("./sim.cjs")],
    { encoding: "utf8", env: { GAME_SHA256: "wrong" } });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /GAME_SHA256 mismatch/);
});

test("X calibration distinguishes explicit abstention from rejected one-post verdicts", () => {
  const script = `
    const reply = JSON.parse(process.argv[1]);
    global.fetch = async () => Response.json({
      choices: [{ message: { content: JSON.stringify(reply) } }],
    });
    process.argv = [process.execPath, require.resolve("../calibrate-x.cjs"), "--whole", "--reverse"];
    require("node:module").runMain();
  `;
  const unclear = { pick: "unclear", instinct: "", ambiguity: "", receipts: [] };
  const invalid = { ...unclear, pick: "adult", instinct: "You weigh the cost.",
    receipts: [{ post: 1, observation: "You consider a tradeoff." }] };
  for (const reply of [unclear, invalid, { pick: "unclear" }]) {
    const result = spawnSync(process.execPath, ["-e", script, JSON.stringify(reply)], {
      cwd: __dirname, env: { VERCEL_OIDC_TOKEN: "mock" }, encoding: "utf8",
    });
    assert.equal(result.status, 1, result.stderr);
    const summary = JSON.parse(result.stdout.trim().split("\n").at(-1));
    const { cases } = require("../calibrate-x.cjs");
    const hits = reply === unclear ? cases.filter(([, target]) => !target).length * 2 : 0;
    assert.deepEqual(summary, { runs: 2 * cases.length, matches: hits, supported: hits,
      invalid: reply === unclear ? 0 : 2 * cases.length, errors: 0 });
  }
});
