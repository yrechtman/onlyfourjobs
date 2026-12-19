const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { readX } = require("./x-read.cjs");
const xPosts = (lines) =>
  lines.map((text, i) => ({ id: String(i + 1), author_id: "42", text }));

test("The 25-post X control uses two distinct safe sources and separates bad output from abstention", async () => {
  const { timeline } = require("./x-timeline.cjs");
  const posts = xPosts(
    Array.from({ length: 29 }, (_, i) => "@example public thought " + i),
  );
  posts[0].in_reply_to_user_id = "88";
  const publicFeed = async (url) => {
    if (!url.includes("/tweets?"))
      return Response.json({ data: { id: "42", protected: false } });
    assert.match(url, /max_results=25&exclude=retweets/);
    return Response.json({ data: posts });
  };
  const output = {
    pick: "sre",
    instinct: "You go looking for the missing variable.",
    receipts: [
      { post: 1, observation: "You ask what the clock measures." },
      { post: 25, observation: "You compare the criteria for each group." },
    ],
    ambiguity: "A few posts are too short to tell.",
  };
  const mock = async (_, opts) => {
    const body = JSON.parse(opts.body);
    assert.equal(body.model, "openai/gpt-6-luna");
    assert.equal(body.reasoning_effort, "none");
    assert.equal(body.max_completion_tokens, 600);
    assert.equal(body.store, false);
    assert.equal(body.providerOptions.gateway.zeroDataRetention, true);
    assert.doesNotMatch(body.messages[0].content, /taste through curation/);
    assert.doesNotMatch(body.messages[1].content, /example|author_id|format/);
    return Response.json({
      choices: [{ message: { content: JSON.stringify(output) } }],
    });
  };
  const read = () =>
    readX(
      "example",
      "fake",
      publicFeed,
      (items) => timeline(items, "example", "fake", mock),
      25,
    );
  const result = await read();
  assert.equal(result.total, 25);
  assert.equal(result.replies, 1);
  assert.equal(result.id, "sre");
  assert.equal(result.examples[1].post, 25);
  assert.equal(result.points, undefined);
  assert.doesNotMatch(JSON.stringify(result), /public thought|\bexample\b/);
  const saved = structuredClone(output);
  output.ambiguity = "Compare that with post 3.";
  assert.equal((await read()).ambiguity, null);
  output.instinct = "You flag the missing variable in post #12.";
  assert.equal((await read()).reason, "copy");
  output.instinct = saved.instinct;
  output.receipts[1].observation = "Tweet 25 raises the same question.";
  assert.equal((await read()).reason, "copy");
  output.receipts = saved.receipts;
  output.receipts[1].post = 1;
  assert.equal((await read()).reason, "copy");
  output.pick = "unclear";
  assert.equal((await read()).reason, "thin");
  posts.length = 0;
  assert.equal((await read()).mode, "sparse");
});

test("X consent selects the matching sample size and reader, even in an older tab", async () => {
  const api = { exports: {} };
  const calls = [];
  vm.runInNewContext(fs.readFileSync("api/x.js", "utf8"), {
    module: api,
    Headers,
    fetch: () => assert.fail("Unexpected network call"),
    process: {
      env: {
        VERCEL_ENV: "production",
        X_PILOT: "1",
        X_BEARER_TOKEN: "test",
        DATABASE_URL: "mock",
      },
    },
    require(name) {
      if (name.endsWith("database.cjs"))
        return () => ({
          query: async () => {
            calls.push("reserve");
            return { rows: [{ status: "ok" }] };
          },
        });
      if (name.endsWith("x-read.cjs"))
        return {
          readX: async (_, token, request, analyze, limit) => {
            calls.push(limit);
            return analyze([]);
          },
        };
      if (name.endsWith("x-model.cjs"))
        return { analyzePosts: () => ({ total: 10 }) };
      if (name.endsWith("x-timeline.cjs"))
        return { timeline: () => ({ total: 25 }) };
      if (name.endsWith("/oidc"))
        return { getVercelOidcTokenSync: () => "fake" };
      return require(name);
    },
  });
  for (const [consent, limit] of [
    ["x-ai-v3", 0],
    ["x-ai-v1", 10],
    ["x-ai-v2", 25],
  ]) {
    calls.length = 0;
    const res = {
      setHeader() {},
      end(body) {
        this.body = body && JSON.parse(body);
      },
    };
    await api.exports(
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "sec-fetch-site": "same-origin",
          origin: "https://onlyfourjobs.com",
          "x-real-ip": "192.0.2.1",
        },
        body: { consent, handle: "example", visit: crypto.randomUUID() },
      },
      res,
    );
    assert.equal(res.statusCode, limit ? 200 : 400);
    assert.deepEqual(calls, limit ? ["reserve", limit] : []);
    if (limit) assert.equal(res.body.total, limit);
    assert.equal(res.body?.version, limit === 25 ? 2 : undefined);
  }
});

test("X sends only numbered text and keeps a single taste signal separate from the job", async () => {
  const { extractSignals } = require("./x-signals.cjs");
  const { samplePosts } = require("./x-read.cjs");
  const posts = xPosts([
    "last page of the report",
    "the appendix explains the chart",
    "thats great",
    "run this today",
    "LAST page of the report.",
  ]);
  posts[1].referenced_tweets = [{ type: "quoted" }];
  posts[2].in_reply_to_user_id = "12";
  posts[3].in_reply_to_user_id = "42";
  const { items } = samplePosts(posts, "42", 25);
  const axes = { hot: 3, slop: 4, sre: 4, adult: 1 };
  const rubric = {
    shipping: 4,
    explaining: 3,
    community: 0,
    judgment: 1,
    tooling: 2,
  };
  let output = {
    pick: "unclear",
    receipts: [],
    instinct: "",
    ambiguity: "",
    axes,
    rubric,
    editorialPicks: [{ post: 1, strength: "hint" }],
  };
  let calls = 0;
  const read = () =>
    extractSignals(items, "fake", async (_, opts) => {
      calls++;
      const body = JSON.parse(opts.body);
      assert.equal(body.store, false);
      assert.equal(body.providerOptions.gateway.zeroDataRetention, true);
      assert.equal(body.providerOptions.openai.reasoningEffort, "none");
      assert.equal(body.max_completion_tokens, 360);
      assert.equal(body.temperature, 0);
      assert.deepEqual(
        Object.keys(body.response_format.json_schema.schema.properties),
        ["axes", "rubric", "editorialPicks"],
      );
      assert.deepEqual(
        JSON.parse(body.messages[1].content),
        items.map(({ post, text }) => ({ post, text })),
      );
      return Response.json({
        choices: [{ message: { content: JSON.stringify(output) } }],
      });
    });
  const partial = await read();
  assert.equal(calls, 1);
  assert.equal(partial.id, undefined);
  assert.equal(await extractSignals(items.slice(0, 4), "fake"), null);
  assert.deepEqual(partial, {
    version: "x-signals-v1",
    axes,
    rubric,
    taste: 1,
    counts: { total: 5, originals: 2, replies: 1, threads: 1, quotes: 1 },
  });
  assert.doesNotMatch(
    JSON.stringify(partial),
    /appendix|selection|example|report/,
  );
  output = {
    ...output,
    pick: "sre",
    instinct: "You check how each number was calculated.",
    receipts: [
      { post: 1, observation: "You check the table at the end." },
      { post: 2, observation: "You look for the source of the graph." },
    ],
  };
  const hint = { post: 1, strength: "hint" },
    clear = { post: 2, strength: "clear" };
  for (const [selections, expected] of [
    [[], 0],
    [[clear], 2],
    [[hint, { ...clear, strength: "hint" }], 2],
    [[hint, clear], 3],
    [[hint, hint], null],
    [[hint, { post: 5, strength: "clear" }], null],
    [[{ post: 6, strength: "hint" }], null],
    [[{ post: 1, strength: "bogus" }], null],
  ]) {
    output.editorialPicks = selections;
    const r = await read();
    assert.equal(r.taste, expected);
    assert.equal(r.id, undefined);
  }
  for (const invalid of [
    { hot: 11 },
    { adult: -1 },
    { sre: "8" },
    { slop: 3.1 },
    { other: 4 },
  ]) {
    output.axes = { ...axes, ...invalid };
    const r = await read();
    assert.equal(r, null);
  }
  output.axes = axes;
  output.rubric = { ...rubric, tooling: null };
  assert.equal(await read(), null);
});

test("Calibration fixture contains anonymous signal vectors only", () => {
  const fixture = require("./x-signals.fixture.json");
  assert.equal(Object.keys(fixture).length, 15);
  for (const [key, row] of Object.entries(fixture)) {
    assert.match(key, /^sample-\d{2}$/);
    assert.deepEqual(Object.keys(row), [
      "version",
      "counts",
      "axes",
      "rubric",
      "taste",
    ]);
    assert.equal(row.version, "x-signals-v1");
    const { total, originals, replies, threads, quotes } = row.counts;
    assert.deepEqual(Object.keys(row.counts), [
      "total",
      "originals",
      "replies",
      "threads",
      "quotes",
    ]);
    assert.ok(
      Object.values(row.counts).every(
        (n) => Number.isInteger(n) && n >= 0 && n <= 25,
      ),
    );
    assert.equal(total, originals + replies + threads + quotes);
    assert.deepEqual(Object.keys(row.axes), ["hot", "slop", "sre", "adult"]);
    assert.deepEqual(Object.keys(row.rubric), [
      "shipping",
      "explaining",
      "community",
      "judgment",
      "tooling",
    ]);
    assert.ok(
      [...Object.values(row.axes), ...Object.values(row.rubric)].every(
        (n) => Number.isInteger(n) && n >= 0 && n <= 10,
      ),
    );
    assert.ok([0, 1, 2, 3].includes(row.taste));
  }
});
