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

// Stand in for the HTTP boundary and the gateway, using the same numeric
// request, strict output checks and quiz replay as a player would get.
async function play(seed, sources, contributing, combined, expected) {
  const quiz = quizRun("hot", 0.3, seed);
  const before = game.result(quiz.answers, quiz.signals);
  assert.equal(before.id, seed === 29 ? "smooth" : "hot");
  assert.equal(before.points[before.order[0]] - before.points[before.runner], seed === 6 ? 2 : 4);
  const calls = [], inputs = [];
  const fetch = async (url, options) => {
    calls.push(url);
    const input = model.input(JSON.parse(options.body));
    const result = await model.analyze(input, "offline", async (_, opts) => {
      inputs.push(JSON.parse(JSON.parse(opts.body).messages[1].content));
      if (!combined) return new Response(null, { status: 503 });
      const bySource = { quiz: hot, ...contributing };
      const reasons = [{ source: "quiz", text: "You led with the demo." }];
      const content = JSON.stringify({ combined, bySource, reasons });
      return Response.json({ choices: [{ message: { content } }] });
    });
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
  for (const state of [skip, failed]) await play(29, { github: state, x: state }, {});
});

test("A close Hot Person quiz can move to Adult with GitHub or Slop Cannon with X", async () => {
  await play(6, { github, x: failed }, { github: adult }, adult, "adult");
  await play(6, { github: skip, x }, { x: slop }, slop, "slop");
});

test("Both reads can produce Smooth. A tie outside Smooth follows the quiz order", async () => {
  const outlines = { github: adult, x: slop };
  await play(6, { github, x }, outlines, flat, "smooth");
  await play(6, { github, x }, outlines, { ...hot, slop: 9 }, "hot");
});

test("Opt-outs and quiet accounts send presence only. A clear lead survives contrary scores", async () => {
  await play(15, { github: optOut, x: quiet }, { github: hot, x: hot }, hot, "hot");
  await play(15, { github: optOut, x: optOut }, { github: hot, x: hot }, adult);
  for (const bad of [adult, { ...hot, slop: 9 }, flat])
    await play(15, { github, x: skip }, { github: adult }, bad);
});

test("An outage or malformed score preserves Smooth, but valid receipts can move it", async () => {
  const sources = { github: optOut, x };
  const outlines = { github: hot, x: slop };
  await play(29, sources, outlines);
  await play(29, sources, outlines, { ...slop, hot: 99 });
  await play(29, sources, outlines, slop, "slop");
});
