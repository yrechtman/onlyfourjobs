const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { PGlite } = require("@electric-sql/pglite");
const { snapshot, insert } = require("./record.cjs");
const handler = require("../api/runs.js");
const game = require("../prototype/game.js");
const payload = () => ({
  id: crypto.randomUUID(),
  seq: 1,
  v: 1,
  seconds: 0,
  undos: 0,
  nudges: 0,
  median: 3000,
  seen: false,
  replay: false,
  fault: false,
  saved: 0,
  shared: 0,
  path: [],
});
function complete() {
  const run = [];
  while (run.length < game.total) {
    const q = game.current(run);
    if (q.kind === "confess") run.push(true);
    else if (q.kind === "speed")
      run.push(q.pairs.map((pair, i) => (i ? Object.keys(pair)[0] : null)));
    else if (q.kind === "chaos")
      run.push({ count: q.feed.length, taps: ["sre", "hot", "sre"] });
    else run.push(Object.keys(q.choices)[0]);
  }
  return {
    ...payload(),
    seq: 4,
    seconds: 75,
    path: run,
    seen: true,
    shared: 2,
    saved: 5,
  };
}
test("Only possible choices, durations and launch counts reach SQL", () => {
  const s = complete();
  assert.ok(snapshot(s));
  for (const patch of [
    { v: 2 },
    { seconds: -1 },
    { median: Infinity },
    { id: "x" },
    { shared: 16 },
    { path: [] },
    { path: ["hello"] },
    { path: [["hot"]] },
    { path: [...s.path.slice(0, 7), ["hot"]] },
    { path: [...s.path.slice(0, -1), { count: 1, taps: ["hot"] }] },
  ])
    assert.equal(snapshot({ ...s, ...patch }), null);
});
test("POST-only endpoint rejects untrusted and malformed traffic before connecting", async () => {
  for (const [patch, code] of [
    [{ method: "GET" }, 405],
    [{ headers: { "sec-fetch-site": "cross-site" } }, 403],
    [{ headers: {} }, 415],
    [{ body: "{" }, 400],
    [{ body: { ...payload(), garbage: "a".repeat(2048) } }, 413],
    [{ body: { id: "bad" } }, 400],
  ]) {
    const res = { setHeader() {}, end() {} };
    await handler(
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        ...patch,
      },
      res,
    );
    assert.equal(res.statusCode, code);
  }
});
test("Real Postgres reports stay accurate after duplicate or reordered writes", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const schema = fs.readFileSync(__dirname + "/schema.sql", "utf8");
  await db.exec(schema);
  await db.exec(schema);
  const done = complete(),
    earlier = { ...payload(), id: done.id };
  for (const s of [
    earlier,
    done,
    done,
    earlier,
    { ...payload(), fault: true },
  ]) {
    await db.query(insert, snapshot(s));
  }
  const report = async (view) =>
    (await db.query("select * from quiz." + view)).rows;
  const [daily] = await report("daily");
  assert.equal(+daily.visits, 2);
  assert.equal(+daily.starts, 1);
  assert.equal(+daily.finishes, 1);
  assert.equal(+daily.errors, 1);
  assert.equal(
    +(await report("launch")).find((a) => a.role === "sre").handled,
    2,
  );
  assert.equal(
    (await report("speed")).find((a) => a.choice === "pass").pair,
    1,
  );
  assert.equal((await report("choices")).length, 12);
  assert.equal((await report("results")).length, 1);
  assert.equal(+(await report("cards")).find((c) => c.card === 2).shares, 1);
  assert.equal((await report("progress")).length, 2);
});
test("Telemetry emits valid anonymous snapshots, survives network failure, resets at replay", () => {
  const events = {},
    sent = [],
    answers = [],
    signals = { ms: [3000], nudged: 0, undos: 0 };
  const context = {
    document: { addEventListener() {} },
    game,
    location: { protocol: "https:" },
    crypto,
    clearTimeout,
    setTimeout,
    addEventListener: (k, f) => (events[k] = f),
    fetch: async (_, opts) => {
      sent.push(JSON.parse(opts.body));
      throw Error("offline");
    },
  };
  context.window = context;
  vm.runInNewContext(
    fs.readFileSync(__dirname + "/../prototype/telemetry.js", "utf8"),
    context,
  );
  const stats = context.startQuizStats(answers, signals);
  for (const a of complete().path) {
    answers.push(a.taps ? { ...a, shown: { all: a.count } } : a);
    stats.progress();
  }
  stats.reveal();
  stats.card("saved", 1);
  stats.card("saved", 4);
  stats.card("shared", 4);
  events.pagehide();
  stats.replay();
  answers.length = 0;
  stats.reset();
  assert.equal(sent.length, 8);
  assert.equal(sent.at(-2).saved, 2);
  assert.equal(sent.at(-2).shared, 0);
  assert.ok(sent.at(-2).replay);
  assert.notEqual(sent.at(-1).id, sent[0].id);
  assert.ok(sent.every(snapshot));
});
