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
    { shared: 32 },
    { path: [] },
    { path: ["hello"] },
    { path: [["hot"]] },
    { path: [...s.path.slice(0, 7), ["hot"]] },
    { path: [...s.path.slice(0, -1), { count: 1, taps: ["sre"] }] },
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
  stats.card("saved", 5);
  stats.card("shared", 5);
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

const githubModel = require("./github-model.cjs");
const githubHandler = require("../api/github.js");
const githubInput = {
  counts: [9, 1, 1, 2, 0],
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
    { counts: [0] },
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
    "UPDATE quiz.github_budget SET attempts=1999 WHERE bucket='month'",
  );
  assert.equal(await allowed(key), true);
  assert.equal(await allowed("b".repeat(32)), false);
});

test("The same work can have different rhythms, and caption text cannot change a score", async (t) => {
  const sample = (step) =>
    githubModel.sample({
      counts: [6, 0, 0, 0, 0],
      items: Array.from({ length: 6 }, (_, i) => [
        "commit",
        i * step,
        1,
        "Repair import case " + i,
      ]),
    });
  const short = sample(7),
    long = sample(12000);
  const fast = githubModel.verdict(modelOutput, short);
  const slow = githubModel.verdict(modelOutput, long);
  assert.equal(fast.subject, slow.subject);
  assert.equal(fast.style, "slop");
  assert.equal(slow.style, "sre");
  assert.equal(fast.proof, "6 commits in 35 min");
  assert.match(slow.proof, /41 days/);
  assert.equal(githubModel.verdict(modelOutput, sample(0)).style, null);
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
  assert.doesNotMatch(
    JSON.stringify(calls[0]),
    /minutesAgo|burst|project|reviews/,
  );
  assert.doesNotMatch(JSON.stringify(calls[1]), /Repair import/);
  assert.equal(compared.headline, fast.headline);
  assert.equal(compared.headline, "You build the guardrails at full speed.");
  assert.deepEqual(compared.points, fast.points);
});

const { readX, summarize } = require("./x-read.cjs");
const xPosts = (lines) =>
  lines.map((text, i) => ({ id: String(i + 1), author_id: "42", text }));
test("X counts work clues once per post and keeps ambiguous or sparse samples unclassified", () => {
  const lines = [
    "Built a prototype",
    "Shipped and released",
    "Live now!",
    "Fixed the link",
    "Thanks",
  ];
  const posts = xPosts(lines);
  posts[3].in_reply_to_user_id = "42";
  posts[4].in_reply_to_user_id = "99";
  const res = summarize(
    [
      ...posts,
      posts[0],
      { ...posts[1], id: "6", author_id: "88" },
      { ...posts[0], id: "7", referenced_tweets: [{ type: "retweeted" }] },
    ],
    "42",
  );
  assert.deepEqual(res, {
    id: "slop",
    points: { slop: 3, sre: 1, hot: 1, adult: 0 },
    replies: 1,
    threads: 1,
    quotes: 0,
    total: 5,
  });
  assert.equal(summarize(posts.slice(0, 4), "42").id, null);
  assert.equal(summarize(xPosts([...lines, "Fixed login"]), "42").id, null);
  for (const [line, id] of [
    ["My advice is to wait", "adult"],
    ["Fixed a regression", "sre"],
    ["Join us", "hot"],
  ]) {
    assert.equal(summarize(xPosts(Array(5).fill(line)), "42").id, id);
  }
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
    const batch = await Promise.all(
      Array.from({ length: 105 }, (_, i) => reserve(i + 10, i + 10)),
    );
    assert.equal(batch.filter((v) => v === "ok").length, 95);
    assert.equal(batch.filter((v) => v === "full").length, 10);
    await db.exec(schema);
    assert.equal(await reserve(444, 444), "full");
    assert.equal(
      (await db.query("select attempts from quiz.x_pilot")).rows[0].attempts,
      100,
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
    process: { env },
    Headers,
    require(name) {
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
  const body = { handle: "octocat", visit: crypto.randomUUID(), consent: true };
  const post = async (patch = {}, extra = {}) => {
    const res = { setHeader() {}, end() {} };
    await endpoint.exports(
      { method: "POST", headers, body: { ...body, ...patch }, ...extra },
      res,
    );
    return res.statusCode;
  };
  assert.equal(await post({ consent: false }), 400);
  assert.equal(await post({ handle: "../test" }), 400);
  assert.equal(await post({ answers: [] }), 400);
  assert.equal(
    await post({}, { headers: { ...headers, origin: "https://example.org" } }),
    403,
  );
  env.X_PILOT = "0";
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
  const read = await workModel.analyze("Enterprise sales", "test");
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
    "UPDATE quiz.work_budget SET attempts=14999 WHERE bucket='month'",
  );
  assert.equal(await allowed("d".repeat(32)), true);
  assert.equal(await allowed("e".repeat(32)), false);
});
