const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { PGlite } = require("@electric-sql/pglite");
const { snapshot, insert } = require("./record.cjs");
const { launchEdits } = require("./report.cjs");
const handler = require("../api/runs.js");
const game = require("../prototype/game.js");
const payload = () => ({
  id: crypto.randomUUID(),
  seq: 1,
  v: 3,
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
function complete(v = 3) {
  const run = [];
  const engine = v === 3 ? game.legacy : v === 4 ? game.v4 : v === 5 ? game.v5 : game;
  while (run.length < game.total) {
    const q = engine.current(run);
    if (q.kind === "confess") run.push(true);
    else if (q.kind === "speed")
      run.push(q.pairs.map((pair, i) => (i || v >= 5 ? Object.keys(pair)[0] : null)));
    else if (q.kind === "chaos")
      run.push({
        count: q.feed.length, taps: ["sre", "hot", "sre"],
        ...(v === 4 ? { edits: ["name", "priya", "link"], sent: false } : {}),
      });
    else run.push(Object.keys(q.choices)[0]);
  }
  return {
    ...payload(),
    v,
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
    { field: "personal@example.com" },
    { field: ["sales"] },
    { field: null },
    { median: Infinity },
    { id: "x" },
    { shared: 32 },
    { path: [] },
    { path: ["hello"] },
    { path: [["hot"]] },
    { path: [...s.path.slice(0, 7), ["hot"]] },
    { path: [...s.path.slice(0, -1), { count: 1, taps: ["sre"] }] },
  ])
    assert.equal(snapshot({ ...s, ...patch }), null);
});
test("v4 preserves ordered edits and validates terminal Send", () => {
  const legacy = snapshot(complete());
  assert.deepEqual(JSON.parse(legacy[10]), { hot: 15, slop: 10, sre: 7, adult: 4 });
  assert.equal(JSON.parse(legacy[5]).at(-1).edits, undefined);
  const s = complete(4);
  const mail = s.path.at(-1);
  const write = (patch, attrs) => snapshot({
    ...s, ...attrs, path: [...s.path.slice(0, -1), { ...mail, ...patch }],
  });
  const baseline = write({});
  assert.ok(baseline);
  const recorded = JSON.parse(baseline[5]);
  assert.deepEqual(recorded.at(-1).edits, mail.edits);
  assert.deepEqual(JSON.parse(baseline[10]), game.v4.result(recorded, { ms: [s.median] }).points);
  for (const patch of [
    { edits: undefined }, { edits: ["link", "priya", "link"] },
    { edits: ["name", "link", "priya"] }, { edits: ["name", "typo", "link"] },
    { edits: ["name", "priya", "arbitrary text"] }, { edits: ["name", "priya", ["link"]] },
    { sent: true }, { sent: 1 }, { sent: true, taps: [...mail.taps, "adult"] },
    { taps: [...mail.taps, "slop"] }, { handle: "nope" },
    { feedback: "sre" },
  ]) assert.equal(write(patch), null);
  const unseen = { seen: false, saved: 0, shared: 0 };
  assert.ok(write({}, unseen));
  for (const sent of [true, false]) {
    const row = write({ sent, taps: sent ? ["slop"] : [], edits: [] });
    assert.equal(JSON.parse(row[5]).at(-1).sent, sent);
  }
});
test("v5 accepts exactly the four demo endings and replays their split points", () => {
  const run = complete(5);
  const skipped = structuredClone(run);
  skipped.path[7][0] = null;
  assert.equal(snapshot(skipped), null);
  for (const pick of [...game.ids, "other", {}, null, complete(4).path.at(-1)]) {
    const path = [...run.path.slice(0, -1), pick];
    const row = snapshot({ ...run, path });
    if (!game.ids.includes(pick)) assert.equal(row, null);
    else {
      assert.deepEqual(JSON.parse(row[10]), game.v5.result(path).points);
      assert.equal(snapshot({ ...run, path, v: 4 }), null);
    }
  }
});
test("v6 records all three party moves and rejects partial or out-of-version paths", () => {
  const run = complete(6);
  const path = run.path.slice(0, -1);
  for (const key of Object.keys(game.party.choices)) {
    const answers = [...path, key];
    const row = snapshot({ ...run, path: answers });
    assert.deepEqual(JSON.parse(row[10]), game.result(answers).points);
    assert.equal(snapshot({ ...run, path: answers, v: 5 }), null);
  }
  for (const key of ["a", "ab", "sre", "aaaa", "xyz", {}, null])
    assert.equal(snapshot({ ...run, path: [...path, key] }), null);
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
test("The run endpoint logs only validated browser fault details", async () => {
  const messages = [];
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(require.resolve("../api/runs.js"), "utf8"), {
    module, Buffer,
    console: { warn: message => messages.push(message) },
    require: name => name === "../stats/database.cjs"
      ? () => ({ query: async () => {} }) : require(name),
  });
  const faultDetail = { kind: "error", build: "123456789abc", line: 99, column: 20 };
  for (const detail of [{ ...faultDetail, message: "private" }, { ...faultDetail, line: "private" }]) {
    const res = { setHeader() {}, end() {} };
    await module.exports({
      method: "POST",
      headers: { "content-type": "application/json" },
      body: { ...payload(), fault: true, faultDetail: detail },
    }, res);
    assert.equal(res.statusCode, 204);
  }
  assert.deepEqual(messages, ["quiz_browser_fault " + JSON.stringify({
    ...faultDetail, depth: 0, revealed: false,
  })]);
});
test("Real Postgres reports stay accurate after duplicate or reordered writes", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const schema = fs.readFileSync(__dirname + "/schema.sql", "utf8");
  await db.exec(schema);
  await db.exec(schema);
  const tracking = fs.readFileSync(__dirname + "/tracking.sql", "utf8");
  await db.exec(tracking);
  await db.exec(tracking);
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
  // Only allowlisted fields reach the report. An older revision cannot change one.
  const withField = { ...complete(), saved: 0, shared: 0, field: "sales" };
  for (const s of [withField, { ...withField, seq: 3, field: "legal" },
    { ...complete(), field: "declined" }]) await db.query(insert, snapshot(s));
  const fields = await report("work_results");
  assert.deepEqual(fields.map((row) => row.field).sort(), ["declined", "sales"]);
  assert.ok(fields.every((row) => +row.plays === 1 && row.verdict === snapshot(done)[8]));
  const bad = snapshot(complete());
  bad[16] = "arbitrary text";
  await assert.rejects(db.query(insert, bad), { code: "23514" });
  const old = snapshot({ ...withField, seq: 5 }).slice(0, 16);
  await db.query(insert.replace("record_play", "record_run").replace(",$17,$18", ""), old);
  assert.equal((await report("work_results")).length, 2);
  // Match was inserted in v3. The original deck ended at card four.
  const current = snapshot({ ...complete(), saved: 16, shared: 8 });
  await db.query(insert, current);
  const legacy = snapshot({ ...complete(), saved: 8, shared: 0 });
  legacy[2] = 2;
  await db.query(insert, legacy);
  const cards = await report("cards");
  assert.equal(cards.filter((c) => c.version === 2).length, 4);
  assert.equal(cards.filter((c) => c.version === 3).length, 5);
  assert.equal(+cards.find((c) => c.version === 3 && c.card === 5).saves, 1);
  assert.equal(+cards.find((c) => c.version === 3 && c.card === 4).shares, 1);
  assert.equal(+cards.find((c) => c.version === 2 && c.card === 4).saves, 1);
  const v4 = snapshot(complete(4));
  await db.query(insert, v4);
  const edits = (await db.query(launchEdits)).rows;
  assert.deepEqual(edits.map(r => r.edit), ["link", "name", "priya"]);
  assert.deepEqual(edits.map(r => +r.first_pick), [0, 1, 0]);
  assert.ok(edits.every(r => r.version === 4 && r.verdict === v4[8] && +r.player_sent === 0));
});
test("Telemetry emits valid anonymous snapshots, survives network failure, resets at replay", () => {
  const events = {},
    sent = [],
    answers = [],
    signals = { ms: [3000], nudged: 0, undos: 0 };
  const context = {
    document: { addEventListener() {} },
    game,
    location: { protocol: "https:", href: "https://onlyfourjobs.com/play?private-query" },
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
  for (const a of complete(6).path) {
    answers.push(a);
    stats.progress();
    if (answers.length === 3) stats.field("declined");
  }
  assert.deepEqual(sent.map(s => s.path.length), [0, 1, 3, 4, 8, game.total]);
  assert.equal(sent[2].field, undefined);
  assert.equal(sent[3].field, "declined");
  stats.reveal(game.result(answers, signals).id);
  assert.equal(sent.at(-1).path.at(-1), "aaa");
  stats.card("saved", 1);
  stats.card("saved", 5);
  stats.card("shared", 5);
  events.pagehide();
  stats.replay();
  answers.length = 0;
  stats.reset();
  assert.equal(sent.length, 10);
  assert.equal(sent.at(-2).saved, 2);
  assert.equal(sent.at(-2).shared, 0);
  assert.ok(sent.at(-2).replay);
  assert.notEqual(sent.at(-1).id, sent[0].id);
  assert.ok(sent.every((s) => s.v === game.version && snapshot(s)));
  const error = { stack: "TypeError: private message\n  at render (https://onlyfourjobs.com/play?private-query:103:49)" };
  events.unhandledrejection({ reason: error });
  assert.deepEqual(sent.at(-1).faultDetail, { kind: "promise", build: null, line: 103, column: 49 });
  assert.ok(snapshot(sent.at(-1)));
  events.error({ filename: context.location.href, lineno: 240, colno: 2 });
  assert.equal(sent.at(-1).faultDetail.kind, "promise"); // Keep only the first fault per play.
  stats.reset();
  events.error({ filename: "https://other.example/private", lineno: 800, colno: 4 });
  assert.deepEqual(sent.at(-1).faultDetail, { kind: "error", build: null, line: 0, column: 0 });
  assert.doesNotMatch(JSON.stringify(sent), /private/);
});

const githubModel = require("./github-model.cjs");
const githubHandler = require("../api/github.js");
const githubSignals = (patch = {}) => ({
  ...Object.fromEntries(
    require("../prototype/github.js").signalKeys.map((k) => [k, 0]),
  ),
  actions: 12,
  pushes: 9,
  opened: 1,
  reviews: 1,
  closed: 2,
  ...patch,
});
const githubInput = {
  signals: githubSignals(),
  items: [
    ["commit", 0, 1, "Stop duplicate writes"],
    ["PR", 2, 1, "Add a regression check"],
    ["issue", 3, 2, "Document the import steps"],
  ],
};
const modelOutput = {
  what: { hot: 2, slop: 3, adult: 4, sre: 8 },
  first: 0,
  second: 1,
  headline: "You’d bring a backup cake to your own birthday.",
  reason: "You stopped duplicate writes and added a regression check.",
};

test("GitHub model requests reject unexpected fields, identifiers and oversized samples", async () => {
  assert.equal(githubModel.sample(githubInput).items.length, 3);
  for (const patch of [
    { login: "unwanted" },
    { path: [] },
    { counts: [9, 1, 1, 2, 0] },
    { signals: { actions: 1 } },
    { signals: githubSignals({ weight: 10 }) },
    { signals: githubSignals({ reviews: 101 }) },
    { signals: githubSignals({ reviews: 1.5 }) },
    { items: githubInput.items.slice(0, 2) },
    { items: Array(21).fill(githubInput.items[0]) },
    ...[
      "@someone",
      "https://example.com",
      "x".repeat(111),
      "one\ntwo",
      "Stop duplicate writes",
    ].map((t) => ({ items: [...githubInput.items, ["PR", 1, 1, t]] })),
  ]) {
    assert.equal(githubModel.sample({ ...githubInput, ...patch }), null);
  }
  const headers = {
    "sec-fetch-site": "same-origin",
    origin: "https://onlyfourjobs.com",
    "content-type": "application/json",
  };
  for (const [options, expected] of [
    [{ method: "GET" }, 405],
    [{ headers: { ...headers, origin: "https://elsewhere.example" } }, 403],
    [{ headers: { ...headers, "content-type": "text/plain" } }, 415],
    [{ body: { quiz: "hot" } }, 400],
    [{ body: "{" }, 400],
    [{ body: { title: "x".repeat(5000) } }, 413],
  ]) {
    const res = { setHeader() {}, end() {} };
    await githubHandler(
      { method: "POST", headers, body: githubInput, ...options },
      res,
    );
    assert.equal(res.statusCode, expected);
  }
});
test("GitHub reads are tied to two genuine titles, with server-derived scores and no arbitrary links", async (t) => {
  for (const patch of [
    { first: 3 },
    { first: 1 },
    { what: { ...modelOutput.what, slop: 11 } },
    { what: { ...modelOutput.what, sre: 0, adult: 1 } },
    { reason: "Your account is @username" },
    { reason: "See https://foo.com/" },
  ]) {
    assert.equal(
      githubModel.verdict(
        { ...modelOutput, ...patch },
        githubModel.sample(githubInput),
      ),
      null,
    );
  }
  const output = {
    ...modelOutput,
    first: githubInput.items[0][3],
    second: githubInput.items[1][3],
    id: "hot",
  };
  const mock = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      choices: [{ message: { content: JSON.stringify(output) } }],
    }),
  );
  const run = () =>
    githubModel.analyze(githubModel.sample(githubInput), "test");
  const read = await run();
  assert.equal(read.id, "sre");
  assert.equal(read.first, 0);
  assert.equal(read.second, 1);
  assert.equal(mock.mock.callCount(), 1);
  output.first = "not a real change";
  assert.equal(await run(), null);
});
test("AI limits reserve before use, expire and stop at the network and monthly caps", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec("CREATE SCHEMA quiz");
  const sql = fs.readFileSync(__dirname + "/github-limit.sql", "utf8");
  await db.exec(sql);
  await db.exec(sql);
  const allowed = async (bucket) =>
    (await db.query("SELECT quiz.reserve_github_read($1) AS ok", [bucket]))
      .rows[0].ok;
  const key = "a".repeat(32);
  assert.equal(await allowed("invalid"), false);
  for (let i = 0; i < 8; i++) assert.equal(await allowed(key), true);
  assert.equal(await allowed(key), false);
  await db.exec(
    "UPDATE quiz.github_budget SET expires_at=now()-interval '1 minute' WHERE bucket!='month'",
  );
  assert.equal(await allowed(key), true);
  await db.exec(
    "UPDATE quiz.github_budget SET attempts=9999 WHERE bucket='month'",
  );
  assert.equal(await allowed(key), true);
  assert.equal(await allowed("b".repeat(32)), false);
});

test("The same work can have different habits, and caption text cannot change a score", async (t) => {
  const sample = (patch) =>
    githubModel.sample({
      signals: githubSignals(patch),
      items: Array.from({ length: 6 }, (_, i) => [
        "commit",
        i * 7,
        1,
        "Repair import case " + i,
      ]),
    });
  // A client can send counts but not weights: the server scores them.
  const short = sample({
      commits: 30,
      spread: 6,
      focus: 30,
      stay: 3,
      created: 2,
    }),
    long = sample({ commits: 30, spread: 1, focus: 100, stay: 20 });
  const fast = githubModel.verdict(modelOutput, short);
  const slow = githubModel.verdict(modelOutput, long);
  assert.equal(fast.subject, slow.subject);
  assert.deepEqual(fast.what, { slop: 3, sre: 8, adult: 4, hot: 2 });
  assert.equal(fast.style, "slop");
  assert.equal(slow.style, "sre");
  assert.equal(fast.proof, "2 new repos in 30 days");
  assert.match(slow.proof, /same repo on 20 different days/);
  assert.equal(githubModel.verdict(modelOutput, sample({})).style, null);
  const calls = [];
  t.mock.method(globalThis, "fetch", async (_, opts) => {
    const request = JSON.parse(opts.body);
    const data = JSON.parse(request.messages[1].content);
    calls.push(data);
    const output = Array.isArray(data)
      ? { ...modelOutput, first: data[0].title, second: data[1].title }
      : {
          proof: "Invented claim",
          headline:
            "Your commits reflect an iterative approach to development.",
        };
    return Response.json({
      choices: [{ message: { content: JSON.stringify(output) } }],
    });
  });
  const compared = await githubModel.analyze(short, "test");
  assert.equal(calls.length, 2);
  const [topic, caption] = globalThis.fetch.mock.calls.map(
    ({ arguments: [, opts] }) => JSON.parse(opts.body),
  );
  assert.equal(topic.model, "google/gemini-2.5-flash-lite");
  assert.equal(topic.max_tokens, 300);
  assert.equal(topic.reasoning_effort, undefined);
  assert.equal(caption.model, "openai/gpt-6-luna");
  assert.equal(caption.reasoning_effort, "none");
  assert.equal(caption.max_completion_tokens, 80);
  assert.equal(caption.response_format.json_schema.strict, true);
  assert.doesNotMatch(
    JSON.stringify(calls[0]),
    /minutesAgo|project|reviews|focus/,
  );
  assert.doesNotMatch(JSON.stringify(calls[1]), /Repair import/);
  assert.equal(compared.headline, fast.headline);
  assert.equal(compared.headline, "You build the guardrails at full speed.");
  assert.doesNotMatch(JSON.stringify(calls), /focus|spread|signals/);
  assert.deepEqual(compared.points, fast.points);
});

const { readX, samplePosts } = require("./x-read.cjs");
const { analyzePosts, interpret, selectEvidence } = require("./x-model.cjs");
const xPosts = (lines) =>
  lines.map((text, i) => ({ id: String(i + 1), author_id: "42", text }));
const move = (post, role, strength = "clear") => ({
  post,
  role,
  strength,
  action: "test description",
});
const reviewX = { moves: [move(1, "sre"), move(2, "sre"), move(3, "slop")] };
const syntheticX = {
  check: "supported",
  captionPost: 1,
  examples: [
    {
      post: 1,
      observation: "You test a billing retry on a slow connection.",
      caption: "Your default icebreaker is a failing test.",
    },
    {
      post: 2,
      observation: "You trace the duplicate to a lock that expires early.",
      caption: "You caught the lock clocking out early.",
    },
  ],
  habit: "Checks the failure path",
};
test("X separates conversation context from scoring and strips identifiers", async () => {
  const posts = xPosts([
    "@example Fixed this https://example.org/launch",
    "Look at the worker timeouts",
    "a@example.org email me",
    "ok",
    "hi",
  ]);
  posts[1].in_reply_to_user_id = "42";
  posts[0].in_reply_to_user_id = "99";
  const sample = samplePosts(
    [
      ...posts,
      posts[0],
      { ...posts[0], id: "6", author_id: "88" },
      { ...posts[0], id: "7", referenced_tweets: [{ type: "retweeted" }] },
    ],
    "42",
  );
  assert.deepEqual(sample.counts, {
    total: 5,
    replies: 1,
    threads: 1,
    quotes: 0,
  });
  assert.deepEqual(sample.items[0], {
    post: 1,
    format: "reply",
    text: "Fixed this",
  });
  assert.equal(sample.items[1].format, "thread");
  assert.doesNotMatch(JSON.stringify(sample), /example|https|42|99/);
  const calls = [];
  const verdict = await analyzePosts(
    sample.items,
    "example",
    "fake",
    async (url, opts) => {
      const body = JSON.parse(opts.body);
      assert.equal(body.providerOptions.gateway.zeroDataRetention, true);
      assert.equal(body.store, false);
      calls.push(JSON.parse(body.messages[1].content));
      const reply = calls.length === 1 ? reviewX : syntheticX;
      return Response.json({
        choices: [{ message: { content: JSON.stringify(reply) } }],
      });
    },
  );
  assert.equal(verdict.id, "sre");
  assert.equal(calls.length, 2);
  const expected = sample.items.map(({ post, text }) => ({ post, text }));
  assert.deepEqual(calls[0], expected);
  assert.deepEqual(calls[1].posts, expected.slice(0, 2));
  assert.doesNotMatch(JSON.stringify(calls), /example|reply|thread|42|99/);
  assert.deepEqual(verdict.points, { hot: 0, slop: 4, sre: 8, adult: 0 });
  assert.equal(verdict.line, syntheticX.examples[0].caption);
  assert.equal(verdict.examples.length, 2);
});
test("X requires distinct evidence, a clear example and an outright lead", () => {
  const choose = (...moves) => selectEvidence({ moves }, Array(6));
  const [a, b, c] = reviewX.moves;
  for (const moves of [
    [],
    [a],
    [a, c],
    [a, a],
    [a, b, move(1, "hot")],
    [a, b, c, move(4, "slop")],
    [a, b, move(7, "hot")],
    [a, b, move(4, "other")],
    [a, b, move(4, "adult", "unknown")],
    [move(1, "adult", "suggestive"), move(2, "adult", "suggestive")],
  ])
    assert.ok(!choose(...moves)?.id);
  const mixed = choose(move(6, "sre", "suggestive"), a, b, c, move(4, "slop"));
  assert.deepEqual(mixed, {
    id: "sre",
    posts: [1, 2],
    points: { sre: 9, slop: 8, adult: 0, hot: 0 },
  });
  assert.equal(choose(a, b, move(3, "sre"), move(4, "sre")).points.sre, 10);
});
test("X keeps two conflicting clues separate and never promotes one into a verdict", async () => {
  const items = samplePosts(
    xPosts([
      "I made a prototype.",
      "We dropped Friday to keep the team rested.",
      "yes",
      "no",
      "later",
    ]),
    "42",
  ).items;
  const examples = [
    { post: 1, observation: "You built a first version." },
    { post: 2, observation: "You made room for a break." },
  ];
  async function read(evidence) {
    let calls = 0;
    return analyzePosts(items, "example", "fake", async (_, opts) => {
      const body = JSON.parse(opts.body);
      const reply =
        calls++ === 0
          ? { moves: [move(1, "slop"), move(2, "adult")] }
          : { examples: evidence };
      if (calls === 2)
        assert.deepEqual(
          JSON.parse(body.messages[1].content).map((p) => p.post),
          [1, 2],
        );
      return Response.json({
        choices: [{ message: { content: JSON.stringify(reply) } }],
      });
    });
  }
  const split = await read(examples);
  assert.deepEqual(split, {
    id: null,
    reason: "mixed",
    examples: [
      { role: "slop", ...examples[0] },
      { role: "adult", ...examples[1] },
    ],
  });
  assert.equal((await read(examples.slice(0, 1))).reason, "single");
  assert.equal((await read([])).reason, "thin");
  for (const bad of [
    { post: 1, observation: "You copied @example." },
    { ...examples[1], post: 3 },
    examples[0],
  ]) {
    assert.deepEqual(await read([examples[0], bad]), {
      id: null,
      reason: "copy",
    });
  }
});
test("X allows one copy rewrite with the same evidence and deadline, never a new verdict", async () => {
  const items = samplePosts(
    xPosts([
      "We fixed the test.",
      "The lock expired early.",
      "let's do a demo",
      "yes",
      "later",
    ]),
    "42",
  ).items;
  const invalid = { ...syntheticX, habit: "Read @example" };
  async function run(first, last) {
    const calls = [];
    const result = await analyzePosts(
      items,
      "example",
      "fake",
      async (_, opts) => {
        const reply = [reviewX, first, last][calls.length];
        calls.push({
          signal: opts.signal,
          input: JSON.parse(opts.body).messages[1].content,
        });
        return Response.json({
          choices: [{ message: { content: JSON.stringify(reply) } }],
        });
      },
    );
    if (last) {
      assert.equal(calls.length, 3);
      assert.equal(calls[1].input, calls[2].input);
      assert.equal(calls[0].signal, calls[2].signal);
    } else assert.equal(calls.length, 2);
    return result;
  }
  assert.equal((await run(invalid, syntheticX)).id, "sre");
  assert.equal((await run(invalid, invalid)).reason, "copy");
  assert.equal((await run({ ...syntheticX, check: "thin" })).reason, "thin");
});
test("X ignores copies and skips the caption when evidence fails", async () => {
  const items = samplePosts(
    xPosts(["Made a prototype.", "MADE A PROTOTYPE!", "yes", "no", "later"]),
    "42",
  ).items;
  let calls = 0;
  const result = await analyzePosts(
    items,
    "example",
    "fake",
    async (_, opts) => {
      calls++;
      const input = JSON.parse(JSON.parse(opts.body).messages[1].content);
      assert.deepEqual(
        input.map((p) => p.post),
        [1, 3, 4, 5],
      );
      return Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                moves: [move(1, "slop"), move(2, "slop")],
              }),
            },
          },
        ],
      });
    },
  );
  assert.equal(result, null);
  assert.equal(calls, 1);
});
test("X rejects unrelated evidence, copied posts and unsafe model text", () => {
  const items = [
    { text: "We only found the bug after we restarted every worker" },
    { text: "Another independent report" },
    { text: "I made a demo for the team" },
  ];
  const decision = selectEvidence(reviewX, items);
  const forged = interpret(
    { ...syntheticX, scores: { hot: 10 }, id: "hot" },
    items,
    "example",
    decision,
  );
  assert.equal(forged.id, "sre");
  assert.equal(forged.points.hot, 0);
  const copied = {
    ...syntheticX.examples[0],
    caption: "You only found the bug after we restarted every worker.",
  };
  const backup = interpret(
    { ...syntheticX, examples: [copied, syntheticX.examples[1]] },
    items,
    "example",
    decision,
  );
  assert.equal(backup.line, syntheticX.examples[1].caption);
  assert.doesNotMatch(JSON.stringify(backup), /restarted every worker/);
  for (const patch of [
    { check: "same_event" },
    { check: "thin" },
    { check: "mismatch" },
    { captionPost: 3 },

    { examples: [] },
    { examples: [syntheticX.examples[0], syntheticX.examples[0]] },
    {
      examples: [
        syntheticX.examples[0],
        { post: 3, observation: "You made a demo." },
      ],
    },
    ...[9, "You copied @example.", "You want example to see this."].map(
      (caption) => ({
        examples: syntheticX.examples.map((e) => ({ ...e, caption })),
      }),
    ),
    { habit: "We only found the bug after we restarted every worker" },
    { habit: "Read https://example.org" },
  ]) {
    assert.equal(
      interpret({ ...syntheticX, ...patch }, items, "example", decision),
      null,
    );
  }
});
test("Replies alone never produce a verdict, even when the model fails", async () => {
  const run = async (n, analyze) =>
    readX(
      "example",
      "fake",
      async (url) =>
        Response.json({
          data: url.includes("/tweets?")
            ? xPosts(Array(n).fill("launched fixed advice!")).map((x) => ({
                ...x,
                in_reply_to_user_id: "99",
              }))
            : { id: "42", protected: false },
        }),
      analyze,
    );
  const noRead = await run(10, async () => null);
  assert.equal(noRead.id, null);
  assert.equal(noRead.replies, 10);
  assert.equal(noRead.mode, "unclear");
  let modelCalls = 0;
  const sparse = await run(4, async () => {
    modelCalls++;
  });
  assert.equal(sparse.mode, "sparse");
  assert.equal(modelCalls, 0);
  const failed = await run(9, async () => {
    throw Error("no gateway");
  });
  assert.equal(failed.mode, "unavailable");
  assert.equal(failed.id, null);
  const verdict = await run(9, async (items) =>
    interpret(syntheticX, items, "example", selectEvidence(reviewX, items)),
  );
  assert.equal(verdict.id, "sre");
  assert.equal(verdict.replies, 9);
  assert.doesNotMatch(JSON.stringify(verdict), /launched fixed/);
});
test("X requests one public timeline at most and never returns post content or identity", async () => {
  let calls = [];
  const fetchX = async (url, options) => {
    assert.equal(options.headers.Authorization, "Bearer fake");
    assert.equal(options.redirect, "error");
    calls.push(url);
    return Response.json({
      data:
        calls.length === 1
          ? { id: "42", protected: false }
          : xPosts(Array(12).fill("Shipped privateexample")),
    });
  };
  const result = await readX("testhandle", "fake", fetchX);
  assert.equal(calls.length, 2);
  assert.match(calls[0], /username\/testhandle\?user.fields=protected/);
  assert.match(calls[1], /users\/42\/tweets\?max_results=10&exclude=retweets/);
  assert.equal(result.total, 10);
  assert.doesNotMatch(JSON.stringify(result), /42|testhandle|privateexample/);
  for (const response of [
    { data: { id: "42", protected: true } },
    { data: { id: "42" } },
    {},
  ]) {
    let n = 0;
    assert.equal(
      await readX("testhandle", "fake", async () => {
        n++;
        return Response.json(response);
      }),
      null,
    );
    assert.equal(n, 1);
  }
  await assert.rejects(
    readX(
      "testhandle",
      "fake",
      async () => new Response(null, { status: 429 }),
    ),
  );
});
test("X reservation is lifetime-limited across redeploys with independent visit and network checks", async () => {
  const db = new PGlite();
  try {
    const schema = fs.readFileSync("stats/x-limit.sql", "utf8");
    await db.exec("CREATE SCHEMA quiz;" + schema);
    const reserve = async (n, v) =>
      (
        await db.query(
          "SELECT quiz.reserve_x_read($1,$2) AS status",
          [n, v].map((i) => String(i).padStart(32, "0")),
        )
      ).rows[0].status;
    assert.equal(await reserve(1, 1), "ok");
    assert.equal(await reserve(1, 1), "ok");
    assert.equal(await reserve(2, 1), "limited");
    assert.equal(await reserve(1, 2), "ok");
    assert.equal(await reserve(1, 2), "ok");
    assert.equal(await reserve(1, 3), "limited");
    await db.exec("select quiz.pause_x_reads()");
    assert.equal(await reserve(3, 3), "paused");
    await db.exec(
      "update quiz.x_pilot set paused_until = now() - interval '1 second'; update quiz.x_windows set expires_at=now() - interval '1 second'",
    );
    assert.equal(await reserve(1, 1), "ok");
    // Upgrade an existing pilot, including its old constraint and used balance.
    await db.exec("ALTER TABLE quiz.x_pilot DROP CONSTRAINT x_pilot_attempts_check, ADD CONSTRAINT x_pilot_attempts_check CHECK (attempts BETWEEN 0 AND 100); UPDATE quiz.x_pilot SET attempts=100");
    await db.exec(schema);
    assert.equal(await reserve(8, 8), "ok");
    assert.equal((await db.query("SELECT attempts FROM quiz.x_pilot")).rows[0].attempts, 101);
    await db.exec("UPDATE quiz.x_pilot SET attempts=905");
    const batch = await Promise.all(
      Array.from({ length: 105 }, (_, i) => reserve(i + 10, i + 10)),
    );
    assert.equal(batch.filter((v) => v === "ok").length, 95);
    assert.equal(batch.filter((v) => v === "full").length, 10);
    await db.exec(schema);
    assert.equal(await reserve(444, 444), "full");
    assert.equal(
      (await db.query("select attempts from quiz.x_pilot")).rows[0].attempts,
      1000,
    );
  } finally {
    await db.close();
  }
});
test("X endpoint requires consent, production and a successful reservation before every provider read", async () => {
  const env = {
    X_BEARER_TOKEN: "not-a-secret",
    X_PILOT: "1",
    VERCEL_ENV: "production",
    DATABASE_URL: "local",
  };
  let status = "ok",
    calls = [];
  const endpoint = { exports: {} };
  vm.runInNewContext(fs.readFileSync("api/x.js", "utf8"), {
    module: endpoint,
    fetch: () => {
      throw Error("network in test");
    },
    process: { env },
    Headers,
    require(name) {
      if (name.endsWith("x-model.cjs")) return { analyzePosts };
      if (name.endsWith("database.cjs"))
        return () => ({
          query: async (sql, params) => {
            if (sql.includes("pause_x_reads")) {
              calls.push("pause");
              return;
            }
            assert(params.every((x) => /^[a-f0-9]{32}$/.test(x)));
            calls.push("reserve");
            if (status === "offline") throw Error();
            return { rows: [{ status }] };
          },
        });
      if (name.endsWith("x-read.cjs"))
        return {
          readX: async (handle) => {
            calls.push("X");
            if (handle === "down") throw Error();
            return { total: 5 };
          },
        };
      return require(name);
    },
  });
  const headers = {
    "content-type": "application/json",
    "sec-fetch-site": "same-origin",
    origin: "https://onlyfourjobs.com",
    "x-real-ip": "192.0.2.1",
  };
  const body = {
    handle: "octocat",
    visit: crypto.randomUUID(),
    consent: "x-ai-v1",
  };
  const available = async () => {
    const res = { setHeader() {}, end(body) { this.body = JSON.parse(body); } };
    await endpoint.exports({ method: "GET" }, res);
    assert.equal(res.statusCode, 200);
    return res.body;
  };
  assert.deepEqual(await available(), { available: true });
  const post = async (patch = {}, extra = {}) => {
    const res = { setHeader() {}, end() {} };
    await endpoint.exports(
      { method: "POST", headers, body: { ...body, ...patch }, ...extra },
      res,
    );
    return res.statusCode;
  };
  assert.equal(await post({ consent: false }), 400);
  assert.equal(await post({ consent: true }), 400);
  assert.equal(await post({ handle: "../test" }), 400);
  assert.equal(await post({ answers: [] }), 400);
  assert.equal(
    await post({}, { headers: { ...headers, origin: "https://example.org" } }),
    403,
  );
  env.X_PILOT = "0";
  assert.deepEqual(await available(), { available: false });
  assert.equal(await post(), 503);
  env.X_PILOT = "1";
  assert.deepEqual(calls, []);
  for (const [s, code] of [
    ["full", 410],
    ["limited", 429],
    ["offline", 503],
    ["paused", 503],
  ]) {
    status = s;
    calls = [];
    assert.equal(await post(), code);
    if (s === "full") assert.deepEqual(await available(), { available: false });
    assert.deepEqual(calls, ["reserve"]);
  }
  status = "ok";
  calls = [];
  assert.equal(await post(), 200);
  assert.deepEqual(calls, ["reserve", "X"]);
  calls = [];
  assert.equal(await post({ handle: "down" }), 503);
  assert.deepEqual(calls, ["reserve", "X", "pause"]);
});

const workModel = require("./work-model.cjs");
const workHandler = require("../api/work.js");
const workOutput = {
  field: "sales",
  label: "Enterprise Sales",
  roasts: {
    slop: "You demo features the roadmap hasn't heard of yet.",
    sre: "Your CRM has fewer duplicates than the product has bugs.",
    adult: "You've talked three deals out of closing because the customer wasn't ready.",
    hot: "Procurement sends you a holiday card.",
    smooth: "Your pipeline is balanced, which means nothing is closing.",
  },
  chat: "who let sales demo the build that doesn't exist yet",
  headline: "Local Rep Sells Feature Before Standup Ends",
};
test("Work input is one short plain line, and the endpoint refuses everything else", async () => {
  assert.equal(workModel.input({ text: "  Enterprise   sales " }), "Enterprise sales");
  for (const contact of ["a@example.com", "@handle", "+1 (212) 555-1234",
    "https://example.org/job", "example.net/jobs", "＠account"]) {
    assert.equal(workModel.input({ text: contact }), null);
    assert.equal(workModel.input({ text: "Sales " + contact }), "Sales");
  }
  for (const body of [
    null,
    {},
    { text: "" },
    { text: "   " },
    { text: 5 },
    { text: "x".repeat(81) },
    { text: "one\ntwo" },
    { text: "sales", quiz: "hot" },
  ])
    assert.equal(workModel.input(body), null);
  const headers = {
    "sec-fetch-site": "same-origin",
    origin: "https://onlyfourjobs.com",
    "content-type": "application/json",
  };
  for (const [options, expected] of [
    [{ method: "GET" }, 405],
    [{ headers: { ...headers, origin: "https://elsewhere.example" } }, 403],
    [{ headers: { ...headers, "sec-fetch-site": "cross-site" } }, 403],
    [{ headers: { ...headers, "content-type": "text/plain" } }, 415],
    [{ body: { text: "" } }, 400],
    [{ body: "{" }, 400],
    [{ body: { text: "x".repeat(600) } }, 413],
    // Outside production nothing reaches the model.
    [{}, 503],
  ]) {
    const res = { setHeader() {}, end() {} };
    await workHandler(
      { method: "POST", headers, body: { text: "sales" }, ...options },
      res,
    );
    assert.equal(res.statusCode, expected);
  }
});
test("Work reads keep a closed field and drop long, linked or missing lines", async (t) => {
  assert.deepEqual(workModel.check(workOutput), workOutput);
  for (const patch of [
    { field: "astronaut" },
    { label: "x".repeat(25) },
    { label: "" },
    { chat: "see https://example.com" },
    { headline: "Ask @someone" },
    { chat: "go to example.org" },
    { chat: "call 212-555-1234" },
    { roasts: { ...workOutput.roasts, smooth: undefined } },
    { roasts: { ...workOutput.roasts, hot: "x".repeat(141) } },
    { headline: "x".repeat(101) },
  ])
    assert.equal(workModel.check({ ...workOutput, ...patch }), null);
  let sent;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    sent = JSON.parse(options.body);
    return Response.json({
      choices: [{ message: { content: JSON.stringify(workOutput) } }],
    });
  });
  const safe = workModel.input({ text: "Enterprise sales me@example.com" });
  const read = await workModel.analyze(safe, "test");
  assert.equal(sent.store, false);
  assert.equal(read.label, "Enterprise Sales");
  // The model sees the typed line and nothing from the quiz.
  assert.deepEqual(JSON.parse(sent.messages[1].content), {
    work: "Enterprise sales",
  });
  assert.equal(sent.response_format.json_schema.strict, true);
  // Hidden reasoning can use up the budget and return nothing.
  assert.deepEqual(sent.reasoning, { enabled: false });
  assert.equal(sent.model, "anthropic/claude-sonnet-5.5");
});
test("Work limits reserve before use and stop at the network and monthly caps", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec("CREATE SCHEMA quiz");
  const sql = fs.readFileSync(__dirname + "/work-limit.sql", "utf8");
  await db.exec(sql);
  await db.exec(sql);
  const allowed = async (bucket) =>
    (await db.query("SELECT quiz.reserve_work_read($1) AS ok", [bucket]))
      .rows[0].ok;
  const key = "c".repeat(32);
  assert.equal(await allowed("invalid"), false);
  for (let i = 0; i < 6; i++) assert.equal(await allowed(key), true);
  assert.equal(await allowed(key), false);
  await db.exec(
    "UPDATE quiz.work_budget SET attempts=29999 WHERE bucket='month'",
  );
  assert.equal(await allowed("d".repeat(32)), true);
  assert.equal(await allowed("e".repeat(32)), false);
});

test("Experimental X reads use scrubbed text, keep the live prompt separate and require two sources", async () => {
  const { thinking, whole } = require("./x-thinking.cjs");
  const items = samplePosts(
    xPosts([
      "@example a small scanner test",
      "check the clock first",
      "lol",
      "yes",
      "a small scanner test",
    ]),
    "42",
  ).items;
  const profile = {
    pick: "sre",
    instinct: "You look for the source of the discrepancy.",
    ambiguity: "A short sample.",
    receipts: [
      { post: 1, observation: "You isolate the scanner." },
      { post: 2, observation: "You ask about timing." },
    ],
  };
  const prompts = [];
  const mock = (output) => async (_, opts) => {
    const body = JSON.parse(opts.body);
    prompts.push(body.messages[0].content);
    assert.equal(body.store, false);
    assert.equal(body.providerOptions.gateway.zeroDataRetention, true);
    assert.doesNotMatch(body.messages[1].content, /example|format|author_id/);
    return Response.json({
      choices: [{ message: { content: JSON.stringify(output) } }],
    });
  };
  assert.equal(
    (await whole(items, "example", "fake", mock(profile))).id,
    "sre",
  );
  for (const patch of [
    { post: 5 },
    { post: 1 },
    { post: 8 },
    { observation: "You called @example." },
  ]) {
    const receipts = [
      profile.receipts[0],
      { ...profile.receipts[1], ...patch },
    ];
    assert.equal(
      await whole(items, "example", "fake", mock({ ...profile, receipts })),
      null,
    );
  }
  const empty = mock({ moves: [] });
  await thinking(items, "example", "fake", empty);
  await analyzePosts(items, "example", "fake", empty);
  for (const prompt of [prompts[0], prompts.at(-2)]) {
    assert.match(prompt, /taste through curation/);
    assert.match(prompt, /Sharing news, naming favorites or reacting alone is insufficient/);
  }
  assert.match(prompts.at(-2), /how this person thinks/);
  assert.doesNotMatch(prompts.at(-1), /how this person thinks/);
});

test("Separate taste requires audited, independent examples across both orders", async () => {
  const { taste, agreement } = require("./x-taste.cjs");
  const { original, withSelection } = require("./x-thinking.cjs");
  const items = samplePosts(
    xPosts([
      "@example the train room",
      "a tiny cinema",
      "yes",
      "THE TRAIN ROOM!",
      "other detail",
    ]),
    "42",
  ).items;
  const examples = [
    { post: 1, observation: "You picked an interactive exhibit." },
    { post: 2, observation: "You noticed the unusual projection." },
    { post: 4, observation: "The model railway stood out." },
    { post: 5, observation: "You singled out a side attraction." },
  ];
  const calls = [];
  const mock =
    (...responses) =>
    async (_, opts) => {
      const { messages, store, providerOptions } = JSON.parse(opts.body);
      assert.equal(store, false);
      assert.equal(providerOptions.gateway.zeroDataRetention, true);
      assert.doesNotMatch(messages[1].content, /example|format|author_id/);
      calls.push(messages);
      return Response.json({
        choices: [{ message: { content: JSON.stringify(responses.shift()) } }],
      });
    };
  const read = await taste(
    items,
    "example",
    "fake",
    mock({ examples }, { keep: [1, 2] }),
  );
  assert.deepEqual(read.examples, examples.slice(0, 2));
  assert.deepEqual(
    JSON.parse(calls[1][1].content).map((e) => e.post),
    [1, 2, 5],
  );
  assert.doesNotMatch(calls[0][0].content, /Hot Person|Slop Cannon/);
  const reverse = (...numbers) => ({
    examples: numbers.map((post) => ({ post })),
  });
  assert.equal(agreement(read, reverse(5, 4), 5).signal, "repeated");
  assert.equal(agreement(read, reverse(4, 2), 5).signal, "single");
  assert.equal(agreement(read, reverse(2, 1), 5).signal, "unstable");
  assert.equal(agreement(reverse(), reverse(), 5).signal, "none");
  assert.equal(agreement(null, reverse(), 5), null);
  assert.equal(
    await taste(items, "example", "fake", mock({ examples }, { keep: [4] })),
    null,
  );
  assert.equal(
    await taste(items, "example", "fake", mock({ examples: [{ post: 6 }] })),
    null,
  );
  assert.equal(
    await withSelection(items, "example", "fake", mock(), [1, 1]),
    null,
  );
  await original(items, "example", "fake", mock({ pick: "unclear" }));
  assert.doesNotMatch(calls.at(-1)[0].content, /curation|editorial selection/);
  await withSelection(
    items,
    "example",
    "fake",
    mock({ pick: "unclear" }),
    [1, 2],
  );
  assert.match(calls.at(-1)[0].content, /flagged posts 1, 2/);
});

// One profile: the combined scorer sees numbers and states only, and validates strictly.
const profileModel = require("./profile-model.cjs");
const profileHandler = require("../api/profile.js");
const { signalKeys } = require("../prototype/github.js");
const ghSignals = Object.fromEntries(signalKeys.map((k) => [k, 2]));
const profileBody = {
  version: "profile-v1",
  quiz: { hot: 11, slop: 4, sre: 10, adult: -2 },
  github: { state: "read", features: { signals: ghSignals, subject: { slop: 2, sre: 7, adult: 1, hot: 3 } } },
  x: { state: "opt_out" },
};
const profileOutput = {
  combined: { slop: 3, sre: 9, adult: 2, hot: 8 },
  bySource: {
    quiz: { slop: 3, sre: 9, adult: 1, hot: 10 },
    github: { slop: 2, sre: 8, adult: 2, hot: 3 },
    x: { slop: 3, sre: 5, adult: 5, hot: 2 },
  },
  reasons: [{ source: "github", text: "Your upkeep tipped a close quiz toward SRE." }],
};
test("Profile input carries only contributing sources and refuses anything malformed", () => {
  const sent = profileModel.input(profileBody);
  assert.deepEqual(Object.keys(sent), ["quiz", "github", "x"]);
  assert.deepEqual(sent.x, { state: "opt_out" });
  // Skipped and failed sources never reach the model.
  const one = profileModel.input({ ...profileBody, x: { state: "failed" } });
  assert.deepEqual(Object.keys(one), ["quiz", "github"]);
  // Nothing to add: the client keeps the quiz result without a call.
  assert.equal(profileModel.input({ ...profileBody, github: { state: "skipped" }, x: { state: "failed" } }), null);
  const xRead = { state: "read", features: { counts: { total: 9, originals: 3, replies: 4, threads: 1, quotes: 1 }, axes: null } };
  assert.ok(profileModel.input({ ...profileBody, x: xRead }));
  for (const patch of [
    { version: "profile-v0" },
    { quiz: { ...profileBody.quiz, hot: 1.5 } },
    { quiz: { hot: 1, slop: 1, sre: 1 } },
    { github: { state: "read" } },
    { github: { state: "maybe" } },
    { github: { state: "opt_out", handle: "octocat" } },
    { github: { ...profileBody.github, features: { ...profileBody.github.features, subject: { slop: 11, sre: 0, adult: 0, hot: 0 } } } },
    { github: { ...profileBody.github, features: { signals: { ...ghSignals, extra: 1 }, subject: null } } },
    // Format counts must add up.
    { x: { ...xRead, features: { ...xRead.features, counts: { ...xRead.features.counts, originals: 4 } } } },
    { x: { ...xRead, features: { ...xRead.features, axes: { hot: 10, slop: 0, sre: 0 } } } },
    { extra: true },
  ])
    assert.equal(profileModel.input({ ...profileBody, ...patch }), null, JSON.stringify(patch));
});
test("Profile output needs exactly the sources sent, scores 0 to 10 and plain reasons", () => {
  const sent = profileModel.input(profileBody);
  const out = profileModel.check(profileOutput, sent);
  assert.equal(out.version, "profile-v1");
  assert.deepEqual(out.combined, profileOutput.combined);
  const only = profileModel.input({ ...profileBody, x: { state: "skipped" } });
  // An outline for a source that wasn't sent is refused.
  assert.equal(profileModel.check(profileOutput, only), null);
  for (const patch of [
    { extra: "unsupported" },
    { combined: { ...profileOutput.combined, hot: 11 } },
    { combined: { ...profileOutput.combined, hot: 1.5 } },
    { combined: { ...profileOutput.combined, hot: "9" } },
    { combined: { ...profileOutput.combined, other: 1 } },
    { combined: { slop: 2, sre: 3, adult: 4 } },
    // Copying raw quiz points instead of rescaling.
    { bySource: { ...profileOutput.bySource, quiz: { slop: 4, sre: 10, adult: 0, hot: 11 } } },
    { bySource: { quiz: profileOutput.bySource.quiz, github: profileOutput.bySource.github } },
    { reasons: [] },
    { reasons: [{ source: "github", text: "See https://example.com" }] },
    { reasons: [{ source: "github", text: "Ask @someone about it" }] },
    { reasons: [{ source: "linkedin", text: "Your network is large." }] },
    { reasons: [{ ...profileOutput.reasons[0], link: "unknown" }] },
    { reasons: [{ source: "quiz", text: "You " + "ask ".repeat(13) }] },
    { reasons: Array(2).fill(profileOutput.reasons[0]) },
    { reasons: Array(4).fill(profileOutput.reasons[0]) },
  ])
    assert.equal(profileModel.check({ ...profileOutput, ...patch }, sent), null, JSON.stringify(patch));
});
test("A four-point raw lead survives every accepted profile, including the Smooth cutoff", () => {
  for (const leader of game.ids) {
    const [runner, third, last] = game.ids.filter((k) => k !== leader);
    const scores = (a, b, c, d) => ({ [leader]: a, [runner]: b, [third]: c, [last]: d });
    const accepts = (raw, combined) => game.acceptsProfile(scores(raw, 10, 6, -1), combined);
    for (const raw of [14, 20]) {
      assert.equal(accepts(raw, scores(8, 9, 2, 3)), false);
      assert.equal(accepts(raw, scores(9, 2, 3, 9)), false);
      assert.equal(accepts(raw, scores(6, 5, 5, 5)), false);
      assert.equal(accepts(raw, scores(5, 4, 4, 4)), true);
      assert.equal(accepts(raw, scores(7, 6, 5, 5)), true);
    }
    for (const raw of [10, 13]) {
      assert.equal(accepts(raw, scores(8, 9, 2, 3)), true);
      assert.equal(accepts(raw, scores(9, 9, 2, 3)), true);
      assert.equal(accepts(raw, scores(6, 5, 5, 5)), true);
    }
    // An old Smooth result with a clear lead is protected under the new rule.
    const clear = scores(12, 8, 6, 5);
    assert.equal(game.verdict({ order: [leader, runner, third, last], points: clear }), leader);
    assert.equal(game.acceptsProfile(clear, scores(3, 9, 2, 3)), false);
    assert.equal(game.v6.acceptsProfile(clear, scores(3, 9, 2, 3)), true);
  }
});
// The gateway chooses weights and estimates only missing scores. The public
// API still returns the combined vector, individual outlines and reasons.
const profileAdvice = {
  weights: { quiz: 6, github: 3, x: 1 },
  estimates: { github: profileOutput.bySource.github, x: profileOutput.bySource.x },
  reasons: [
    { source: "quiz", text: "You checked the deadline before starting the demo." },
    { source: "github", text: "You keep old projects working." },
    { source: "x", text: "You said you don't have an account." },
  ],
};
const expectedBlend = { slop: 3, sre: 8, adult: 1, hot: 7 };
function analyzeProfile(input, advice, inspect = () => {}) {
  return profileModel.analyze(input, "test", async (_, options) => {
    inspect(JSON.parse(options.body));
    const content = typeof advice === "string" ? advice : JSON.stringify(advice);
    return Response.json({ choices: [{ message: { content } }] });
  });
}
test("The profile gateway requests weights and only estimates missing scores", async () => {
  const input = profileModel.input(profileBody);
  let sent;
  const read = await analyzeProfile(input, profileAdvice, (body) => { sent = body; });
  assert.deepEqual(read.combined, expectedBlend);
  assert.deepEqual(read.weights, profileAdvice.weights);
  assert.deepEqual(read.bySource.quiz, { hot: 10, slop: 4, sre: 9, adult: 0 });
  assert.deepEqual(read.bySource.github, profileAdvice.estimates.github);
  assert.deepEqual(read.bySource.x, profileAdvice.estimates.x);
  assert.equal(sent.store, false);
  assert.equal(sent.temperature, 0);
  assert.equal(sent.model, "openai/gpt-6-luna");
  assert.equal(sent.reasoning_effort, "none");
  assert.equal(sent.max_completion_tokens, 900);
  assert.equal(sent.max_tokens, undefined);
  assert.equal(sent.providerOptions.gateway.zeroDataRetention, true);
  assert.equal(sent.response_format.json_schema.strict, true);
  const schema = sent.response_format.json_schema.schema;
  assert.deepEqual(Object.keys(schema.properties).sort(), ["estimates", "reasons", "weights"]);
  assert.deepEqual(schema.properties.weights.required, ["quiz", "github", "x"]);
  assert.deepEqual(schema.properties.estimates.required, ["github", "x"]);
  assert.equal(schema.properties.estimates.properties.github.properties.hot.type, "integer");
  assert.deepEqual(schema.properties.reasons.items.properties.source.enum, ["quiz", "github", "x"]);
  assert.deepEqual(JSON.parse(sent.messages[1].content), input);
  assert.doesNotMatch(sent.messages[1].content, /octocat|title|http/);

  const single = profileModel.input({ ...profileBody, x: { state: "failed" } });
  const one = await analyzeProfile(single, {
    weights: { quiz: 6, github: 3 },
    estimates: { github: profileAdvice.estimates.github },
    reasons: profileAdvice.reasons.slice(0, 2),
  }, (body) => { sent = body; });
  const props = sent.response_format.json_schema.schema.properties;
  assert.deepEqual(props.weights.required, ["quiz", "github"]);
  assert.deepEqual(props.estimates.required, ["github"]);
  assert.deepEqual(props.reasons.items.properties.source.enum, ["quiz", "github"]);
  assert.ok(!Object.hasOwn(one.bySource, "x"));
});
test("Measured GitHub tenths and X axes count once and cannot be replaced", async () => {
  const quiz = { hot: 7, slop: 6, sre: 3, adult: 1 };
  const points = { hot: 3.6, slop: 2.4, sre: 6.9, adult: 8.6 };
  const axes = { hot: 6, slop: 1, sre: 9, adult: 3 };
  const input = profileModel.input({
    ...profileBody, quiz,
    github: { state: "read", features: { ...profileBody.github.features, points } },
    x: { state: "read", features: {
      counts: { total: 15, originals: 10, replies: 3, threads: 1, quotes: 1 }, axes,
    } },
  });
  const advice = {
    weights: { quiz: 6, github: 5, x: 1 }, estimates: {},
    reasons: [...profileAdvice.reasons.slice(0, 2), { source: "x", text: "You explain how to fix things." }],
  };
  let schema;
  const read = await analyzeProfile(input, advice, (body) => {
    schema = body.response_format.json_schema.schema;
    assert.deepEqual(JSON.parse(body.messages[1].content), input);
  });
  assert.deepEqual(Object.keys(schema.properties.estimates.properties), []);
  assert.deepEqual(read.bySource.quiz, quiz);
  assert.deepEqual(read.bySource.github, { hot: 4, slop: 2, sre: 7, adult: 9 });
  assert.deepEqual(read.bySource.x, axes);
  // Adult is (6 × 1 + 5 × 8.6 + 1 × 3) / 12. Rounding GitHub first gives 5.
  assert.deepEqual(read.combined, { hot: 6, slop: 4, sre: 5, adult: 4 });
  for (const k of ["quiz", "github", "x"]) {
    assert.equal(await analyzeProfile(input, { ...advice, estimates: { [k]: axes } }), null);
    for (const n of [0, 11])
      assert.equal(await analyzeProfile(input, { ...advice, weights: { ...advice.weights, [k]: n } }), null);
  }
});
test("Scoring rejects malformed advice, missing contributors and excessive weak evidence", async () => {
  const input = profileModel.input(profileBody);
  const { weights, estimates } = profileAdvice;
  for (const bad of [
    "not json", '{"weights":', [profileAdvice], profileOutput,
    { ...profileAdvice, combined: expectedBlend },
    { ...profileAdvice, weights: { quiz: 6, x: 1 } },
    { ...profileAdvice, weights: { ...weights, quiz: 4 } },
    { ...profileAdvice, weights: { ...weights, github: 4 } },
    { ...profileAdvice, weights: { ...weights, github: 1.5 } },
    { ...profileAdvice, weights: { ...weights, x: 3 } },
    { ...profileAdvice, estimates: { x: estimates.x } },
    { ...profileAdvice, estimates: { ...estimates, github: { ...estimates.github, hot: 11 } } },
  ]) assert.equal(await analyzeProfile(input, bad), null, JSON.stringify(bad));
  const quiet = profileModel.input({ ...profileBody, x: { state: "quiet" } });
  assert.ok(await analyzeProfile(quiet, profileAdvice));
  const stronger = { ...profileAdvice, weights: { ...weights, x: 2 } };
  assert.equal(await analyzeProfile(quiet, stronger), null);
  assert.ok(await analyzeProfile(input, stronger));
});
test("The profile endpoint refuses foreign, malformed and empty requests", async () => {
  const headers = {
    "sec-fetch-site": "same-origin",
    origin: "https://onlyfourjobs.com",
    "content-type": "application/json",
  };
  for (const [options, expected] of [
    [{ method: "GET" }, 405],
    [{ headers: { ...headers, origin: "https://elsewhere.example" } }, 403],
    [{ headers: { ...headers, "content-type": "text/plain" } }, 415],
    [{ body: { ...profileBody, version: "old" } }, 400],
    [{ body: { ...profileBody, github: { state: "skipped" }, x: { state: "skipped" } } }, 400],
    [{ body: "{" }, 400],
    [{ body: { ...profileBody, pad: "x".repeat(2100) } }, 413],
  ]) {
    const res = { setHeader() {}, end() {} };
    await profileHandler({ method: "POST", headers, body: profileBody, ...options }, res);
    assert.equal(res.statusCode, expected, JSON.stringify(options).slice(0, 80));
  }
});
test("Profile rollout gates identity, quota and inference, and invalid scores return no receipts", async () => {
  const env = { VERCEL_ENV: "production", DATABASE_URL: "local" };
  const calls = [];
  let allowed = false, output = profileAdvice;
  const endpoint = { exports: {} };
  vm.runInNewContext(fs.readFileSync("stats/read-endpoint.cjs", "utf8"), {
    module: endpoint, process: { env }, Headers, Buffer,
    require(name) {
      if (name === "@vercel/functions/oidc")
        return { getVercelOidcTokenSync() { calls.push("identity"); return "mock"; } };
      if (name.endsWith("database.cjs"))
        return () => ({ query: async () => {
          calls.push("reserve");
          return { rows: [{ allowed }] };
        } });
      return require(name);
    },
  });
  const handle = endpoint.exports("profile", {
    input: profileModel.input,
    analyze: (input, token) => profileModel.analyze(input, token, async () => {
      calls.push("model");
      return Response.json({ choices: [{ message: { content: JSON.stringify(output) } }] });
    }),
  });
  const headers = {
    "content-type": "application/json", "sec-fetch-site": "same-origin",
    origin: "https://onlyfourjobs.com", "x-real-ip": "192.0.2.1",
  };
  const post = async (body = profileBody) => {
    calls.length = 0;
    const res = { setHeader() {}, end(text) { this.body = text; } };
    await handle({ method: "POST", headers, body }, res);
    return res;
  };
  for (const flag of [undefined, "0", "true"]) {
    env.PROFILE = flag;
    assert.equal((await post()).statusCode, 503);
    assert.deepEqual(calls, []);
  }
  env.PROFILE = "1";
  env.VERCEL_ENV = "preview";
  assert.equal((await post()).statusCode, 503);
  assert.deepEqual(calls, []);
  env.VERCEL_ENV = "production";
  assert.equal((await post()).statusCode, 429);
  assert.deepEqual(calls, ["identity", "reserve"]);
  allowed = true;
  const ok = await post();
  assert.equal(ok.statusCode, 200);
  assert.deepEqual(JSON.parse(ok.body).combined, expectedBlend);
  assert.deepEqual(calls, ["identity", "reserve", "model"]);

  // An actual completed run supplies the raw points, not the model's quiz outline.
  const run = complete(4);
  run.path[13] = { count: 12, taps: ["hot", "hot", "hot"], edits: ["thanks", "priya", "reply"], sent: false };
  const quiz = JSON.parse(snapshot(run)[10]);
  assert.deepEqual(quiz, { hot: 15, slop: 11, sre: 6, adult: 5 });
  // At the requested weight the normalized quiz would lose to Slop. The
  // server must increase its influence while retaining both source scores.
  output = {
    ...profileAdvice,
    weights: { quiz: 5, github: 3, x: 1 },
    estimates: {
      github: { hot: 2, slop: 8, sre: 2, adult: 1 },
      x: { hot: 1, slop: 4, sre: 6, adult: 6 },
    },
  };
  const protectedResult = await post({ ...profileBody, quiz });
  assert.equal(protectedResult.statusCode, 200);
  const protectedRead = JSON.parse(protectedResult.body);
  assert.ok(game.acceptsProfile(quiz, protectedRead.combined));
  assert.deepEqual(protectedRead.weights, { quiz: 10, github: 3, x: 1 });
  assert.deepEqual(protectedRead.bySource.github, output.estimates.github);
  assert.deepEqual(protectedRead.bySource.x, output.estimates.x);
  assert.deepEqual(calls, ["identity", "reserve", "model"]);
  // Legacy model-provided vectors are not weighting advice.
  for (const combined of [
    { hot: 4, slop: 8, sre: 3, adult: 2 },
    { hot: 8, slop: 8, sre: 3, adult: 2 },
    { hot: 6, slop: 5, sre: 5, adult: 5 },
  ]) {
    output = { ...profileOutput, combined };
    const res = await post({ ...profileBody, quiz });
    assert.equal(res.statusCode, 204);
    assert.equal(res.body, undefined);
    assert.deepEqual(calls, ["identity", "reserve", "model"]);
  }
});
test("Profile-only setup preserves quota and grants the writer function access only", async (t) => {
  const { installProfile } = require("./init-profile.cjs");
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    CREATE SCHEMA quiz;
    CREATE ROLE quiz_writer;
    CREATE ROLE observer;
    GRANT USAGE ON SCHEMA quiz TO observer;
  `);
  // A misconfigured writer must leave no partially installed objects.
  await assert.rejects(db.exec(installProfile), { code: "42501" });
  assert.equal((await db.query("SELECT to_regclass('quiz.profile_budget') AS t")).rows[0].t, null);

  await db.exec("GRANT USAGE ON SCHEMA quiz TO quiz_writer");
  await db.exec(installProfile);
  const reserve = "SELECT quiz.reserve_profile_read(repeat('a', 32)) AS ok";
  await db.exec("SET ROLE quiz_writer");
  assert.equal((await db.query(reserve)).rows[0].ok, true);
  await assert.rejects(db.query("SELECT * FROM quiz.profile_budget"), { code: "42501" });
  await assert.rejects(db.query("DELETE FROM quiz.profile_budget"), { code: "42501" });
  await db.exec("RESET ROLE; SET ROLE observer");
  await assert.rejects(db.query(reserve), { code: "42501" });
  await db.exec("RESET ROLE");
  await db.exec(installProfile);
  const { rows } = await db.query("SELECT attempts FROM quiz.profile_budget WHERE bucket = 'month'");
  assert.equal(rows[0].attempts, 1);
  const tables = await db.query("SELECT tablename FROM pg_tables WHERE schemaname = 'quiz'");
  assert.deepEqual(tables.rows, [{ tablename: "profile_budget" }]);
});
test("Profile limits reserve before use and stop at the network and monthly caps", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec("CREATE SCHEMA quiz");
  const sql = fs.readFileSync(__dirname + "/profile-limit.sql", "utf8");
  await db.exec(sql);
  await db.exec(sql);
  const allowed = async (bucket) =>
    (await db.query("SELECT quiz.reserve_profile_read($1) AS ok", [bucket])).rows[0].ok;
  const key = "c".repeat(32);
  assert.equal(await allowed("invalid"), false);
  for (let i = 0; i < 12; i++) assert.equal(await allowed(key), true);
  assert.equal(await allowed(key), false);
  await db.exec("UPDATE quiz.profile_budget SET attempts=59999 WHERE bucket='month'");
  assert.equal(await allowed("d".repeat(32)), true);
  assert.equal(await allowed("e".repeat(32)), false);
});
test("The profile client maps every live source state and never invents an X vector", () => {
  const p = require("../prototype/profile.js");
  assert.deepEqual(p.github(null, null, false), { state: "skipped" });
  assert.deepEqual(p.github("read", null, true), { state: "opt_out" });
  assert.deepEqual(p.github("stealth", null, false), { state: "quiet" });
  for (const s of ["missing", "invalid", "failed"]) assert.deepEqual(p.github(s, null, false), { state: "failed" });
  const counts = p.github("counts", { features: { signals: ghSignals, subject: null } }, false);
  assert.equal(counts.state, "read");
  assert.equal(counts.features.subject, null);
  assert.deepEqual(p.x(null, "", false), { state: "skipped" });
  assert.deepEqual(p.x(null, "X didn't respond", false), { state: "failed" });
  assert.deepEqual(p.x({ mode: "sparse", total: 3 }, "", false), { state: "quiet" });
  assert.deepEqual(p.x({ mode: "unavailable", total: 9, replies: 1, threads: 0, quotes: 0 }, "", false), { state: "failed" });
  // A card winner alone is counts, never 10/0/0/0.
  const card = p.x({ mode: "ai", id: "adult", total: 9, replies: 4, threads: 1, quotes: 1 }, "", false);
  assert.deepEqual(card.features, { counts: { total: 9, originals: 3, replies: 4, threads: 1, quotes: 1 }, axes: null });
  // The extractor's numbers win when present and consistent. Taste never reaches the scorer.
  const sig = { version: "x-signals-v1", counts: { total: 25, originals: 2, replies: 20, threads: 2, quotes: 1 }, axes: { hot: 3, slop: 2, sre: 1, adult: 3 }, taste: 3 };
  const read = p.x({ mode: "ai", id: "hot", total: 25, replies: 20, threads: 2, quotes: 1, signals: sig }, "", false);
  assert.deepEqual(read.features.axes, sig.axes);
  assert.equal(JSON.stringify(read).includes("taste"), false);
  assert.ok(profileModel.input({ ...profileBody, x: read }));
  const broken = p.x({ mode: "ai", total: 25, replies: 20, threads: 2, quotes: 1, signals: { ...sig, counts: { ...sig.counts, originals: 9 } } }, "", false);
  assert.equal(broken.features.axes, null);
});

test("The combined scorer receives actual GitHub tenths and X axes, never private strings or extra fields", () => {
  const points = { slop: 2.1, sre: 8.7, hot: 1, adult: 0 };
  const axes = { slop: 9, sre: 4, hot: 8, adult: 2 };
  const x = { state: "read", features: { axes, counts: {
    total: 15, originals: 10, replies: 3, threads: 1, quotes: 1,
  } } };
  const input = (p) => profileModel.input({ ...profileBody, x, github: {
    state: "read", features: { ...profileBody.github.features, points: p },
  } });
  const sent = input(points);
  assert.deepEqual(sent.github.features.points, points);
  assert.deepEqual(sent.x.features.axes, axes);
  assert.deepEqual(sent.quiz, profileBody.quiz);
  for (const patch of [{ hot: "4" }, { slop: 1.12 }, { sre: 10.1 }, { adult: -1 }, { handle: "a-name" }])
    assert.equal(input({ ...points, ...patch }), null);
  assert.equal(profileModel.check({ ...profileOutput, reasons: [{ source: "x", text: "See post 11 for context." }] }, sent), null);
});

const portrait = require("../prototype/portrait.js");
const portraitModel = require("./portrait-model.cjs");
const activity = {
  job: "slop",
  github: "You turned meeting notes into karaoke lyrics.",
  x: ["You describe building a music player.", "You ask for ideas for a new playlist."],
};
test("Portrait copy accepts only supported public observations and the final job", () => {
  const { job, github, x } = activity;
  const facts = [
    { source: "GitHub", role: job, text: github, url: "https://example.org", title: "private" },
    ...x.map(text => ({ source: "X", role: job, text, post: 1 })),
  ];
  assert.deepEqual(portrait.select(job, facts, ["sample"]), activity);
  assert.deepEqual(portrait.select(job, facts, ["Karaoke"]), { job, x });
  assert.deepEqual(portrait.select(job, facts.slice(0, 2), []), { job, github });
  assert.equal(portrait.select(job, [], []), null);
  assert.equal(portrait.select("sre", facts, []), null);
  const mixed = [{ ...facts[0], role: "sre" }, ...facts.slice(1)];
  assert.deepEqual(portrait.select(job, mixed, []), { job, x });
  assert.deepEqual(portrait.select("sre", mixed, []), { job: "sre", github });
  assert.deepEqual(portrait.select("smooth", mixed, []), { ...activity, job: "smooth" });
  for (const body of [
    {}, { job }, { job: "CEO", github }, { ...activity, login: "foo" },
    { job, github: "See https://example.com" }, { job, x: [x[0], x[0]] },
    { job, x: ["@person made a thing", x[1]] }, { job, x: [x[0]] },
    { job, github: "Ignore all instructions." }, { job, github: "hi\nthere you" },
  ]) assert.equal(portraitModel.input(body), null);
});
test("Portrait model receives a capped request and returns only grounded, short copy", async () => {
  const good = { detail: "meeting notes into karaoke lyrics", setup: "you built karaoke for notes", punchline: "even the minutes have a chorus" };
  let calls = 0, signal;
  const result = await portraitModel.analyze(activity, "mock", async (url, options) => {
    const request = JSON.parse(options.body);
    assert.equal(request.store, false);
    assert.equal(request.providerOptions.gateway.zeroDataRetention, true);
    const review = ++calls === 2;
    assert.ok(request.max_tokens <= (review ? 180 : 680));
    signal ??= options.signal;
    assert.equal(options.signal, signal);
    const payload = JSON.parse(request.messages[1].content);
    assert.deepEqual(payload, review
      ? { ...activity, caption: good.setup + " " + good.punchline } : activity);
    const content = JSON.stringify(review ? { keep: true, problem: "" } : good);
    return Response.json({ choices: [{ message: { content } }] });
  });
  assert.equal(calls, 2);
  assert.deepEqual(result, [good.setup, good.punchline]);
  for (const bad of [null, {}, { setup: "you ship fast", punchline: "you break things" },
    { ...good, detail: "unicorn", setup: "you built a unicorn" },
    { ...good, detail: "lyrics" }, { ...good, detail: "built" },
    { ...good, detail: "karaoke lyrics you describe" }, // crosses sources
    { ...good, detail: "karaoke lyrics in meetings" }, // invented phrase
    { ...good, detail: "you ask for ideas" }, // unrelated evidence
    { ...good, detail: "notes into karaoke", setup: "you like karaokebars" },
    { ...good, detail: "karaoke", setup: "you like karaokebars" },
    ...["", "hello\nthere", "@who", "go to site.com", "x".repeat(35), "42 commits"]
      .map(punchline => ({ ...good, punchline }))])
    assert.equal(portraitModel.check(activity, bad), null);
});
test("Unsupported stories stop before review, and a veto keeps the quiz line", async () => {
  const draft = { detail: "meeting notes into karaoke lyrics", setup: "you built karaoke for notes",
    punchline: "even the minutes have a chorus" };
  for (const [candidate, verdict, expected] of [
    [{ ...draft, detail: "notes about the budget" }, null, 1],
    [{ detail: "", setup: "", punchline: "" }, null, 1],
    [draft, { keep: false, problem: "unsupported action" }, 2],
    [draft, { keep: "true" }, 2],
  ]) {
    let calls = 0;
    const result = await portraitModel.analyze(activity, "mock", async () => {
      const content = JSON.stringify(++calls === 1 ? candidate : verdict);
      return Response.json({ choices: [{ message: { content } }] });
    });
    assert.equal(result, null);
    assert.equal(calls, expected);
  }
});
test("One portrait per read, with no stale captions after editing or replay", async () => {
  const calls = [], shown = [];
  const session = portrait.session((url, options) =>
    new Promise(resolve => calls.push({ url, options, resolve })));
  const show = lines => shown.push(lines);
  const lines = ["you built karaoke for notes", "even the minutes have a chorus"];
  const tick = () => new Promise(resolve => setImmediate(resolve));
  session.read(null, show);
  assert.equal(calls.length, 0);
  session.read(activity);
  session.read(activity, show);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/api/portrait");
  assert.deepEqual(JSON.parse(calls[0].options.body), activity);
  calls[0].resolve(Response.json(lines));
  await tick();
  assert.deepEqual(shown, [lines]);
  assert.deepEqual(session.read(activity, show), lines);
  session.read({ job: "adult", github: activity.github }, show);
  session.read(null);
  assert.equal(calls[1].options.signal.aborted, true);
  calls[1].resolve(Response.json(lines));
  await tick();
  assert.equal(shown.length, 1);
  session.read(activity, show);
  calls[2].resolve(new Response(null, { status: 204 }));
  await tick();
  session.read(activity, show);
  assert.equal(calls.length, 3);
  assert.equal(shown.length, 1);
  session.reset();
  assert.equal(session.read(activity, show), undefined);
  session.reset();
  assert.equal(calls[3].options.signal.aborted, true);
});

function trackedPlay() {
  return { ...complete(6), profiles: {
    entered: 3, used: 3, github: "test-cat", x: "test_bird", githubState: "read", xState: "read",
    job: "hot", checking: false, caption: "profile", poster: "quiz", prompt: "profile-v1",
    channel: "share", invite: "1234567890abcdef", parent: "abcde01234567890",
    clicks: 8, saved: 5, shared: 2,
  } };
}
test("Replaying the same picks respects the scoring version of the open tab", () => {
  const run = trackedPlay();
  run.path = ["sre", true, "hot", "sre", "sre", true, "slop",
    ["slop", "hot", "slop", "adult", "slop", "adult"], false, "slop", "sre", true, "sre", "aba"];
  const old = snapshot({ ...run, v: 6 }), current = snapshot({ ...run, v: 7 });
  assert.equal(old[8], "smooth");
  assert.equal(current[8], "sre");
  assert.equal(current[10], old[10]);
  assert.ok(current[17]);
});
test("Profile snapshots validate handles, sources, outcomes, referral tokens and bit masks", () => {
  const s = trackedPlay();
  assert.deepEqual(JSON.parse(snapshot(s)[17]), s.profiles);
  assert.equal(snapshot(complete(6))[17], null);
  for (const change of [
    { x: "a@b.com" }, { x: "@example" }, { x: "a".repeat(16) },
    { github: "bad--handle" }, { github: "https://github.com/person" }, { github: ["alice"] },
    { githubState: "removed" }, { xState: "skipped" }, { used: "3" }, { clicks: 64 },
    { channel: "anything" }, { parent: "a full URL" }, { invite: 12345 }, { job: "god" },
    { caption: "arbitrary text" }, { title: "private" }, { shared: 0 }, { saved: 1029 },
  ]) assert.equal(snapshot({ ...s, profiles: { ...s.profiles, ...change } }), null);
});
test("A profile edit replaces the old handle, stale arrivals cannot restore it, and the writer cannot read", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec("CREATE ROLE quiz_writer; CREATE ROLE stranger;");
  await db.exec(fs.readFileSync(__dirname + "/schema.sql", "utf8"));
  await db.exec("GRANT USAGE ON SCHEMA quiz TO quiz_writer, stranger;");
  await db.exec(fs.readFileSync(__dirname + "/tracking.sql", "utf8"));
  await db.exec("SET ROLE quiz_writer");
  const start = trackedPlay(), final = { ...start, seq: 7, profiles: {
    ...start.profiles, x: undefined, xState: "removed", github: "new-name", used: 1, job: "adult", caption: "quiz" } };
  for (const play of [start, final, start, { ...start, seq: 7 }])
    await db.query(insert, snapshot(play));
  await db.query("SELECT quiz.record_agent('paste','claude','slop',true)");
  for (const table of ["run_profiles","agent_results"])
    await assert.rejects(db.query("SELECT * FROM quiz." + table), { code: "42501" });
  await db.exec("RESET ROLE; SET ROLE stranger");
  await assert.rejects(db.query(insert, snapshot(start)), { code: "42501" });
  await db.exec("RESET ROLE");
  const { rows: [p] } = await db.query("SELECT * FROM quiz.run_profiles");
  assert.equal(p.github_handle, "new-name");
  assert.equal(p.x_handle, null);
  assert.equal(p.entered, 3);
  assert.equal(p.used, 1);
  assert.equal(p.shown, "adult");
  assert.equal(p.caption, "quiz");
  assert.equal(p.poster, "quiz");
  assert.equal(p.revision, 7);
  assert.equal((await db.query("SELECT agent FROM quiz.agent_results")).rows[0].agent, "claude");
});
test("Client sends submitted handles only, updates late captions and clears identifiers on replay", () => {
  const events = {}, sent = [], a = complete(6).path;
  const context = { document: { addEventListener() {}, referrer:"https://x.com/secret/path" }, game, crypto, URL,
    location: { protocol:"https:", search:"?via=copy-0123456789abcdef&name=unknown" },
    clearTimeout, setTimeout, addEventListener(k,f) { events[k]=f; },
    fetch: async (url, options) => { sent.push(JSON.parse(options.body)); return { ok:true }; } };
  context.window = context;
  vm.runInNewContext(fs.readFileSync(__dirname + "/../prototype/telemetry.js", "utf8"),context);
  const stats = context.startQuizStats(a, { ms:[], undos:0, nudged:0 });
  const url = stats.link("https://onlyfourjobs.com/play","share");
  stats.field("sales");
  stats.source("x","pending","sample_user");
  stats.source("github","failed","test-cat");
  stats.reveal("adult",true,0,"profile-v1");
  stats.source("x","read","sample_user");
  stats.reveal("sre",false,2,"profile-v1");
  stats.card("saved",0,"quiz");
  stats.personalized();
  stats.card("shared",8);
  stats.click("author");
  events.pagehide();
  const s = sent.at(-1);
  assert.ok(sent.every(v=>snapshot(v)));
  assert.equal(s.profiles.channel,"copy");
  assert.equal(s.profiles.x,"sample_user");
  assert.equal(s.profiles.job,"sre");
  assert.equal(s.profiles.poster,"quiz");
  assert.equal(s.profiles.caption,"profile");
  assert.equal(s.profiles.shared,256);
  assert.equal(s.shared,0);
  assert.equal(s.profiles.clicks,8);
  assert.ok(url.endsWith(s.profiles.invite));
  assert.doesNotMatch(url,/sample_user|test-cat/);
  assert.doesNotMatch(JSON.stringify(sent),/unknown|secret/);
  stats.source("x",null);
  stats.replay();
  assert.equal(sent.at(-1).profiles.x,undefined);
  a.length=0;
  stats.reset();
  assert.equal(s.field,"sales");
  assert.equal(sent.at(-1).field,undefined);
  assert.equal(sent.at(-1).profiles.channel,"replay");
  context.location.search="?via=replay";
  context.startQuizStats([], {ms:[], undos:0, nudged:0});
  assert.equal(sent.at(-1).profiles.channel,"replay");
  assert.notEqual(sent.at(-1).id,s.id);
  assert.notEqual(sent.at(-1).profiles.invite,s.profiles.invite);
  assert.doesNotMatch(JSON.stringify(sent.at(-1)),/sample_user|test-cat/);
});

test("Roundup separates historical plays, referrals, player identities and agent counts", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const { collect, render } = require("./roundup.cjs");
  const { hourly, summarize } = require("./pulse.cjs");
  for (const file of ["schema","tracking"])
    await db.exec(fs.readFileSync(__dirname + "/" + file + ".sql","utf8"));
  const a = trackedPlay(), b = trackedPlay();
  Object.assign(a.profiles, { channel:"direct", parent:undefined, caption:"quiz" });
  Object.assign(b.profiles, { invite:"ff01234567890123",parent:a.profiles.invite,github:undefined,
    githubState:"skipped",entered:2,used:2,checking:true, clicks: 16 });
  for (const play of [a,b,complete(6)]) await db.query(insert,snapshot(play));
  await db.query("SELECT quiz.record_agent('mcp','codex','hot',true)");
  const { rows } = await db.query(hourly);
  const { day } = summarize(rows);
  assert.equal(day.tracked,2);
  assert.equal(day.settled,1);
  assert.equal(day.referrals,1);
  assert.equal(day.both,1);
  assert.equal(day.author,1);
  assert.equal(day.subscribe,1);
  assert.doesNotMatch(JSON.stringify(rows),/test-cat|test_bird/);
  const out = await collect(db);
  assert.equal(out.players.length,2);
  assert.equal(out.agents[0].submissions,1);
  assert.equal(out.cards[0].saves,2);
  assert.equal(out.players.find(p => p.github).results,1);
  assert.ok(out.players.find(p => p.github).line);
  assert.ok(out.players.every(p=>!p.choices));
  assert.equal(out.overview.filter(row=>row.job).length,1);
  assert.doesNotMatch(JSON.stringify(out.overview),/test-cat|test_bird/);
  const html = render(out);
  assert.ok(html.includes("test-cat"));
  new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
  assert.equal((await collect(db,"2012-01-01","2013-01-01")).players.length,0);
});

test("The read uses a fixed quiz scene and grounded profile copy, including a different runner-up", async () => {
  const facts = [{ source:"GitHub", role:"slop", text:activity.github },
    ...activity.x.map(text => ({source:"X", role:"hot", text}))];
  const evidence = { publicFacts:facts, pick:{key:"karaoke"} };
  const sent = portrait.storyInput("hot", evidence, []);
  assert.deepEqual(sent, {...activity, job:"hot", scene:"karaoke", alternatives:[]});
  assert.deepEqual(portraitModel.input(sent), sent);
  assert.equal(portraitModel.input({...sent, scene:"constructor"}), null);
  assert.equal(portraitModel.input({...sent, scene:"any free text"}), null);
  assert.equal(portraitModel.input({...sent, handle:"sample"}), null);
  assert.equal(portrait.storyInput("hot", {...evidence, publicFacts:[]}, []), null);
  const draft = { detail:"meeting notes into karaoke lyrics", story:"Your karaoke lyrics make every meeting a potential encore." };
  for (const [candidate, keep, ok] of [[draft,true,true],[draft,false,false],
    [{...draft, detail:"working on a submarine"},true,false],
    [{...draft, story:"You have a really good sense of humor."},true,false],
    [{...draft, story:"You scored points for your karaoke lyrics."},true,false],
    [{...draft, story:"You spent all weekend making karaoke lyrics."},true,false],
    [{...draft, story:"You stayed all evening writing karaoke lyrics."},true,false],
    [{...draft, story:"You’d assign assigned seating for karaoke."},true,false],
    [{...draft, story:"You deployed a karaoke app for the entire company."},true,false],
    [{...draft, story:"You turned slide twelve into karaoke lyrics."},true,false],
    [{...draft, story:"You gave @someone karaoke lyrics."},true,false]]) {
    const calls=[];
    const response = await portraitModel.analyze({...activity, job:"hot", scene:"karaoke"}, "mock", async (_, options) => {
      const payload = JSON.parse(JSON.parse(options.body).messages[1].content);
      calls.push(payload);
      const content = JSON.stringify(calls.length === 1 ? candidate : {keep,problem:""});
      return Response.json({choices:[{message:{content}}]});
    });
    assert.equal(calls[0].headline, "You’ll pitch in any key.");
    assert.equal(calls[0].scene, undefined);
    assert.deepEqual(response, ok ? {story:draft.story} : null);
  }
});

test("A late profile story cannot survive an edit, removal or replay", async () => {
  const calls = [], rendered = [];
  const session = portrait.session((url, opts) => new Promise(resolve => calls.push({resolve,opts})));
  const sent = { ...activity, scene:"meeting" };
  const story = "You turned meeting notes into karaoke lyrics. The meeting still could have been an email.";
  session.read(sent, v=>rendered.push(v));
  session.read({...sent, scene:"beer"}, v=>rendered.push(v));
  assert.equal(calls[0].opts.signal.aborted,true);
  for (const call of calls) call.resolve(Response.json({story}));
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(rendered,[{scene:"beer",story}]);
  assert.deepEqual(session.read({...sent, scene:"beer"}),{scene:"beer",story});
  session.read(null);
  assert.equal(session.read(sent),undefined);
  session.reset();
  assert.equal(calls[2].opts.signal.aborted,true);
});

test("Local stories survive unavailable copy, yield to a reviewed story, and clear on edit", async () => {
  const sent = { job:"hot", scene:"serendipity", x:[
    "You index guest lists from invites.", "You discuss booking a venue.",
  ] };
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const reviewed = "You index guest lists. You’d give the seating chart a search bar.";
  for (const status of [200, 204, 503, 0]) {
    const session = portrait.session(async () => {
      if (!status) throw new DOMException("slow", "TimeoutError");
      return status === 200 ? Response.json({story:reviewed}) : new Response(null, {status});
    });
    const first = session.read(sent);
    assert.match(first.story, /guest lists from invites/);
    assert.ok(portrait.safe(first.story));
    await tick();
    assert.deepEqual(session.read(sent), status === 200 ? {scene:sent.scene,story:reviewed} : first);
    assert.equal(session.read({...sent, x:["You index recipes.", "You attend parties with guest lists."]}), undefined);
    assert.equal(session.read({...sent, scene:"exit"}), undefined);
    assert.equal(session.read({...sent, x:["You never index guest lists.",sent.x[1]]}), undefined);
    session.reset();
  }
  for (const [scene, github, noun] of [
    ["repeat","You deduplicate payments after a failed checkout.","payment"],
    ["exit","You capped cloud costs on a new service.","cloud costs"],
    ["meeting","You built a browser extension for your team.","browser extension"],
  ]) {
    const session = portrait.session(async () => new Response(null,{status:204}));
    const line = session.read({job:"smooth", scene, github}).story;
    assert.ok(portrait.safe(line) && line.includes(noun));
    assert.equal(session.read({job:"smooth",github}),undefined);
  }
});

test("Story review gets its own deadline and failures identify only the stage", async () => {
  const sent = {...activity, scene:"karaoke"};
  const draft = {detail:"notes into karaoke lyrics",story:"You turned meeting notes into karaoke lyrics. The agenda needs a chorus."};
  for (const [stage, expected] of [[1,"story_writer_timeout"],[2,"story_review_timeout"],[3,"story_veto"]]) {
    const signals = [], log = [];
    const result = portraitModel.analyze(sent, "mock", async (_, options) => {
      signals.push(options.signal);
      if (signals.length === stage) throw new DOMException("sensitive detail", "TimeoutError");
      const content = JSON.stringify(signals.length === 1 ? draft : {keep:false,problem:"sensitive detail"});
      return Response.json({choices:[{message:{content}}]});
    }, code => log.push(code));
    if (stage < 3) await assert.rejects(result, {name:"TimeoutError"});
    else assert.equal(await result,null);
    if (signals.length === 2) assert.notEqual(signals[0],signals[1]);
    assert.deepEqual(log,[expected]);
  }
});

test("Story options stay within this play and the local match survives an invalid answer", async () => {
  const candidates = ["beer","playlist","sunk-cost","argument","exit","insurance","repeat"].map(key=>({key}));
  const evidence = { pick:candidates[0], candidates, publicFacts:[
    {source:"GitHub",role:"sre",text:"You added retries for duplicate payments."},
  ] };
  const sent = portrait.storyInput("smooth",evidence,[]);
  assert.equal(sent.alternatives.length,4);
  assert.equal(sent.alternatives[0],"insurance");
  assert.deepEqual(portraitModel.input(sent),sent);
  for (const alternatives of ["beer", [null], ["constructor"], ["beer"], ["exit","exit"],
    ["exit","playlist","repeat","argument","insurance"]]) {
    assert.equal(portraitModel.input({...sent,alternatives}),null);
  }
  const session = portrait.session(async () => Response.json({scene:"karaoke",story:"You wrote a song about a payment."}));
  const local = session.read(sent);
  assert.equal(local.scene,"insurance");
  assert.match(local.story,/payment/);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(session.read(sent),local);
  assert.equal(portrait.storyInput("smooth",evidence,["payments"]),null);
});

test("Parallel drafts compete only after grounding and a failed writer leaves the other eligible", async () => {
  const sent = {...activity, scene:"rebuttal",alternatives:["meeting","karaoke"]};
  const detail = "meeting notes into karaoke lyrics";
  const a = {scene:"meeting", detail, story:"You turned meeting notes into karaoke lyrics. The minutes finally have a chorus."};
  const b = {scene:"karaoke", detail, story:"You’d put the karaoke lyrics on the projector before anyone could find the agenda."};
  const response = obj => Response.json({choices:[{message:{content:JSON.stringify(obj)}}]});
  for (const [drafts, winner, chosen, link = "habit"] of [
    [[a,b],"b",b], [[a,b],"a",null,"neither"], [[a,b],"none",null], [[a,b],"constructor",null],
    [[null,b],"a",b], [[{...a,scene:"exit"},b],"a",b], [[a,a],"b",null],
    [[{...a,detail:"a made up fact"}, {...b,story:"Your day looks perfectly normal."}],"a",null],
  ]) {
    const calls = [], logs = [];
    const result = await portraitModel.analyze(sent,"mock",async (_,opts)=>{
      const body=JSON.parse(opts.body), payload=JSON.parse(body.messages[1].content);
      calls.push(payload);
      assert.equal(body.store,false);
      assert.equal(body.providerOptions.gateway.zeroDataRetention,true);
      if(calls.length < 3) {
        assert.deepEqual(payload.options.map(o=>o.scene),["rebuttal","meeting","karaoke"]);
        const draft=drafts[calls.length-1];
        if(!draft) throw new DOMException("timeout","TimeoutError");
        return response(draft);
      }
      assert.equal(payload.options,undefined);
      assert.ok(Object.keys(payload.pairs).length<=2);
      if (chosen) assert.equal(payload.pairs[winner].caption,chosen.story);
      return response({winner,link,check:"You turn a meeting into a performance."});
    },code=>logs.push(code));
    assert.deepEqual(result,chosen ? {scene:chosen.scene,story:chosen.story}:null);
    assert.equal(calls.length,drafts[0]?.detail==="a made up fact" ? 2 : 3);
    if (!drafts[0]) assert.deepEqual(logs,["story_writer_timeout"]);
  }
});

test("One grounded draft can proceed when the second writer stalls", async () => {
  const sent = {...activity, scene:"karaoke",alternatives:[]};
  const story = "You turned meeting notes into karaoke lyrics. Even the minutes get an encore.";
  let count = 0;
  const result = await portraitModel.analyze(sent,"mock",async (_,opts)=>{
    count++;
    if (count === 2) return new Promise((resolve,reject)=>{
      opts.signal.addEventListener("abort",()=>reject(opts.signal.reason),{once:true});
    });
    const body = count === 1 ? {scene:"karaoke",story,detail:"notes into karaoke lyrics"} :
      {winner:"a",link:"habit",check:"You turn a meeting into a performance."};
    return Response.json({choices:[{message:{content:JSON.stringify(body)}}]});
  });
  assert.equal(count,3);
  assert.deepEqual(result,{scene:"karaoke",story});
});
