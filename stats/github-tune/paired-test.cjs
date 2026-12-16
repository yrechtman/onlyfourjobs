const test = require("node:test");
const assert = require("node:assert/strict");
const { signalKeys } = require("../../prototype/github.js");
const { evaluate } = require("./paired.cjs");

const slop = { hot: 2, adult: 3, slop: 9, sre: 0 };
const flat = { hot: 5, adult: 5, slop: 6, sre: 5 };
const github = { state: "read", features: {
  signals: Object.fromEntries(signalKeys.map((k) => [k, 1])), subject: slop,
} };
const x = { state: "read", features: {
  counts: { total: 5, originals: 2, replies: 2, threads: 1, quotes: 0 }, axes: flat,
} };
const row = { label: "slop", github, x };

test("Dry runs are deterministic. Reject any non-anonymous or incomplete row before scoring", async (t) => {
  const request = t.mock.fn(() => assert.fail("Unexpected request"));
  t.mock.method(global, "fetch", request);
  const plan = await evaluate([row]);
  assert.deepEqual(plan, await evaluate([row]));
  assert.equal(plan.plannedCalls, 9);
  assert.equal(plan.quiz.n, 3);
  assert.equal(plan.github, undefined);
  for (const bad of [
    { ...row, login: "name" }, { ...row, label: "engineer" },
    { ...row, github: { ...github, titles: [] } },
    { ...row, x: { state: "skipped" } },
    { ...row, x: { state: "read", features: { ...x.features, text: "raw" } } },
    { ...row, github: { state: "read", features: { ...github.features, subject: { ...slop, hot: "9" } } } },
  ]) await assert.rejects(evaluate([row, bad], { token: "mock", request }), /row 2/);
  assert.equal(request.mock.callCount(), 0);
});

test("The three source combinations use identical quizzes and the production scorer with failures paired", async () => {
  const calls = [];
  const request = async (url, opts) => {
    const body = JSON.parse(opts.body);
    const sent = JSON.parse(body.messages[1].content);
    calls.push(sent);
    if (calls.length === 4) throw Error("unavailable");
    if (calls.length === 7) return Response.json({ choices: [] });
    // Keep the raw 12-point lead in run two. Run three can become Smooth.
    const combined = calls.length === 6 ? flat : slop;
    const bySource = Object.fromEntries(Object.keys(sent).map((source) => [source, combined]));
    const reasons = [{ source: "quiz", text: "You built a prototype." }];
    const content = JSON.stringify({ combined, bySource, reasons });
    return Response.json({ choices: [{ message: { content } }] });
  };
  const report = await evaluate([row], { token: "mock", request });
  assert.equal(calls.length, 9);
  for (let i = 0; i < 3; i++) {
    const { quiz } = calls[i];
    assert.deepEqual(calls[i], { quiz, github });
    assert.deepEqual(calls[i + 3], { quiz, x });
    assert.deepEqual(calls[i + 6], { quiz, github, x });
  }
  assert.deepEqual([report.quiz.hits, report.github.hits, report.x.hits, report.both.hits], [2, 3, 1, 2]);
  assert.equal(report.github.helped, 1);
  assert.equal(report.x.harmed, 1);
  assert.equal(report.x.losses.slop, 1);
  assert.equal(report.x.smooth, 1);
  assert.equal(report.x.failures.request, 1);
  assert.equal(report.both.failures.invalid, 1);
  assert.doesNotMatch(JSON.stringify(report), /prototype|signals|axes|answers|reasons/);
});

test("The holdout stops immediately on a budget limit", async () => {
  let attempts = 0;
  const request = async () => { attempts++; throw Error("BUDGET"); };
  await assert.rejects(evaluate([row], { token: "mock", request }), /BUDGET/);
  assert.equal(attempts, 1);
});
