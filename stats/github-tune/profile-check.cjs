// npm run check:profile — exercise the shipped scoring contract offline.
// The replies below are scripted examples. No model quality is measured.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const game = require("../../prototype/game.js");
const model = require("../profile-model.cjs");
const { signalKeys } = require("../../prototype/github.js");
const { quizRun } = require("./cases.cjs");

const client = fs.readFileSync(require.resolve("../../prototype/profile.js"), "utf8");
const hot = { hot: 9, slop: 7, sre: 2, adult: 5 };
const adult = { hot: 7, slop: 4, sre: 3, adult: 9 };
const slop = { hot: 7, slop: 8, sre: 2, adult: 4 };
const flat = { hot: 6, slop: 5, sre: 5, adult: 5 };
const github = { state: "read", features: {
  signals: { ...Object.fromEntries(signalKeys.map((k) => [k, 0])), reviews: 12 },
  subject: adult,
} };
const { counts, axes } = require("../x-signals.fixture.json")["sample-07"];
const x = { state: "read", features: { counts, axes } };
const skip = { state: "skipped" }, failed = { state: "failed" };
const optOut = { state: "opt_out" }, quiet = { state: "quiet" };

const reasons = [{ source: "quiz", text: "You led with the demo." }];

// Script the final API scores to exercise the browser and quiz replay.
async function play(seed, sources, contributing, combined, expected) {
  const quiz = quizRun("hot", 0.3, seed);
  const before = game.result(quiz.answers, quiz.signals);
  assert.equal(before.id, seed === 27 ? "smooth" : "hot");
  assert.equal(before.points[before.order[0]] - before.points[before.runner], seed === 54 ? 2 : seed === 27 ? 0 : 4);
  const calls = [], inputs = [];
  const fetch = async (url, options) => {
    calls.push(url);
    const input = model.input(JSON.parse(options.body));
    inputs.push(input);
    if (!combined) return new Response(null, { status: 503 });
    const bySource = { quiz: hot, ...contributing };
    const result = model.check({ combined, bySource, reasons }, input);
    return result ? Response.json(result) : new Response(null, { status: 204 });
  };
  const browser = vm.runInNewContext(client + "\nreceiptsProfile", { game, fetch });
  const read = await browser.score(quiz.scores, sources);
  const after = game.result(quiz.answers, quiz.signals, read?.combined);
  const keys = Object.keys(contributing);
  assert.deepEqual(calls, keys.length ? ["/api/profile"] : []);
  const sent = Object.fromEntries(keys.map((k) => [k, sources[k]]));
  assert.deepEqual(inputs, keys.length ? [{ quiz: before.points, ...sent }] : []);
  if (!expected) {
    assert.equal(read, null);
    assert.deepEqual(after, before);
    return;
  }
  assert.deepEqual(after.quiz, before.quiz);
  assert.deepEqual(after.points, combined);
  assert.equal(after.id, expected);
  assert.equal(after.comp.type, expected === "smooth" ? "smooth" : expected + "/" + after.runner);
}

test("Skipping or failing both reads preserves the entire quiz without a request", async () => {
  for (const state of [skip, failed]) await play(27, { github: state, x: state }, {});
});

test("A close Hot Person quiz can move to Adult with GitHub or Slop Cannon with X", async () => {
  await play(54, { github, x: failed }, { github: adult }, adult, "adult");
  await play(54, { github: skip, x }, { x: slop }, slop, "slop");
});

test("Both reads can produce Smooth. A tie outside Smooth follows the quiz order", async () => {
  const outlines = { github: adult, x: slop };
  await play(54, { github, x }, outlines, flat, "smooth");
  await play(54, { github, x }, outlines, { ...hot, slop: 9 }, "hot");
});

test("Opt-outs and quiet accounts send presence only. A clear lead survives contrary scores", async () => {
  await play(24, { github: optOut, x: quiet }, { github: hot, x: hot }, hot, "hot");
  await play(24, { github: optOut, x: optOut }, { github: hot, x: hot }, adult);
  for (const bad of [adult, { ...hot, slop: 9 }, flat])
    await play(24, { github, x: skip }, { github: adult }, bad);
});

test("An outage or malformed score preserves Smooth, but valid receipts can move it", async () => {
  const sources = { github: optOut, x };
  const outlines = { github: hot, x: slop };
  await play(27, sources, outlines);
  await play(27, sources, outlines, { ...slop, hot: 99 });
  await play(27, sources, outlines, slop, "slop");
});

// Here only the gateway is scripted. The server computes every combined score.
const closeQuiz = { slop: 10, sre: 1, adult: 2, hot: 7 };
const measured = {
  github: { state: "read", features: {
    ...github.features, points: { slop: 0.6, sre: 2, adult: 9.8, hot: 1 },
  } },
  x: { state: "read", features: { counts, axes: { slop: 1, sre: 4, adult: 10, hot: 2 } } },
};
const bothWeights = { quiz: 6, github: 7, x: 7 };

function blend(sources, weights, estimates = {}, quiz = closeQuiz) {
  const sent = model.input({ version: model.version, quiz, github: skip, x: skip, ...sources });
  assert.ok(sent);
  return model.analyze(sent, "offline", async () => {
    if (!weights) return new Response(null, { status: 503 });
    const content = JSON.stringify({ weights, estimates, reasons });
    return Response.json({ choices: [{ message: { content } }] });
  });
}

test("Either account can change a close quiz using its measured scores", async () => {
  const gh = await blend({ github: measured.github }, { quiz: 6, github: 7 });
  const xOnly = await blend({ x: measured.x }, { quiz: 6, x: 7 });
  assert.deepEqual(gh.combined, { slop: 5, sre: 2, adult: 6, hot: 4 });
  assert.deepEqual(xOnly.combined, { slop: 5, sre: 3, adult: 6, hot: 4 });
});

test("Both measured accounts contribute to the same weighted average", async () => {
  const read = await blend(measured, bothWeights);
  assert.deepEqual(read.weights, bothWeights);
  assert.deepEqual(read.combined, { slop: 4, sre: 2, adult: 8, hot: 3 });
});

test("A four-point lead gains enough quiz weight to win outright while retaining both accounts", async () => {
  const quiz = { ...closeQuiz, hot: 6 };
  const read = await blend(measured, bothWeights, {}, quiz);
  assert.ok(read.weights.quiz > bothWeights.quiz);
  assert.equal(read.weights.github, 7);
  assert.equal(read.weights.x, 7);
  assert.ok(game.acceptsProfile(quiz, read.combined));
  assert.ok(read.combined.adult > quiz.adult);
});

test("Only unmeasured sources can receive estimates", async () => {
  const read = await blend({ x: optOut }, { quiz: 6, x: 2 }, { x: adult });
  assert.deepEqual(read.combined, { slop: 9, sre: 2, adult: 4, hot: 7 });
  assert.equal(await blend(measured, bothWeights, { x: slop }), null);
});

test("A gateway outage propagates to the API for quiz-only fallback", async () => {
  await assert.rejects(blend(measured, null), /gateway_503/);
});

test("Rounding never gives identical inputs different visible shares", () => {
  const { shareLabels } = require("../../prototype/profile.js");
  assert.deepEqual(shareLabels([10, 3, 3]), ["62%", "19%", "19%"]);
  assert.deepEqual(shareLabels([10, 2, 2]), ["72%", "14%", "14%"]);
  assert.deepEqual(shareLabels([7, 7, 7]), ["33⅓%", "33⅓%", "33⅓%"]);
  assert.deepEqual(shareLabels([7, 7]), ["50%", "50%"]);
  for (let quiz = 5; quiz <= 200; quiz++) for (let gh = 1; gh <= 10; gh++) {
    for (let x = 1; x <= 10; x++) {
      const weights = [quiz, gh, x];
      const shares = shareLabels(weights);
      const sum = shares.reduce((n, s) => n + (s === "33⅓%" ? 100 / 3 : parseInt(s)), 0);
      assert.equal(sum, 100);
      assert.ok(!shares.includes("0%"));
      for (const [i, weight] of weights.entries())
        assert.equal(shares[i], shares[weights.indexOf(weight)]);
    }
  }
});
