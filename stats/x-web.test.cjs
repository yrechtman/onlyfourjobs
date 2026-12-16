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
