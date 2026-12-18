const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const agent = require("./quiz.cjs");
const game = require("../prototype/game.js");
const handler = require("../api/agent.js");
const card = require("./card.cjs");
const { signalKeys } = require("../prototype/github.js");

// The quiz alone narrowly favors SRE. Both profiles favor Adult.
const base = "93angnndababbbbaaacdbdbbbbbabbb";
const answers = agent.answersFrom(agent.decode(base));
const points = { hot: 1, slop: 2, sre: 1, adult: 10 };
const story = "You caught the release risk during the demo.";
const portrait = ["You filed a bug for tomorrow.", "Then fixed it before lunch."];
const secret = /fixture-gh|fixture_x|raw activity|private detail/i;
const decode = payload => JSON.parse(Buffer.from(payload, "base64url"));
const encode = data => Buffer.from(JSON.stringify(data)).toString("base64url");
const source = ["github", "x", "profile", "evidence", "portrait", "agent-profile"]
  .map(name => readFileSync(require.resolve("../prototype/" + name + ".js"), "utf8"))
  .join("\n").replace("export default async function", "async function") + "\npersonalizeAgent";

// Exercise the actual account readers against their per-handle caches. The
// scoring endpoint gets numbers only, the writers get screened observations.
async function play(fragment, { fail, tell = false, echo = false } = {}) {
  const reads = [], posts = [];
  const stash = {
    get(kind, login) {
      reads.push([kind, login]);
      if (kind === "gh1") return {
        state: fail === "github" ? "failed" : "read",
        subject: "adult", sampled: 4, evidence: "You check the launch date twice.",
        points, data: "raw activity", features: {
          signals: Object.fromEntries(signalKeys.map(k => [k, 0])), subject: points,
        },
      };
      return fail === "x" ? { mode: "unavailable" } : {
        version: 2, mode: "ai", id: "adult", total: 10, text: "raw activity",
        examples: [{ post: 1, observation: "You questioned a release date." },
          { post: 2, observation: "You noticed a costly mistake." }],
        signals: { version: "x-signals-v1", axes: points,
          counts: { total: 10, originals: 10, replies: 0, quotes: 0, threads: 0 } },
      };
    },
  };
  const run = runInNewContext(source, {
    game, stash, crypto: globalThis.crypto, URLSearchParams, TextEncoder, btoa,
    AbortController, AbortSignal, setTimeout, clearTimeout,
    fetch: async (url, init) => {
      const body = JSON.parse(init.body);
      posts.push({ url, body });
      if (url === "/api/portrait") return Response.json(body.scene
        ? { scene: body.scene, story: echo ? "You called " + reads[0][1] + " for help." : story }
        : portrait);
      if (fail === "score") return new Response(null, { status: 503 });
      const bySource = { quiz: game.profileQuizPoints(body.quiz) }, weights = { quiz: 5 };
      for (const k of ["github", "x"]) {
        if (body[k].state !== "read") continue;
        bySource[k] = points;
        weights[k] = 10;
      }
      const combined = game.combineProfile(bySource, weights);
      return Response.json({
        version: "profile-v1", combined, weights, bySource: { ...bySource, quiz: points },
        reasons: [{ source: "quiz", text: "A private detail." }],
      });
    },
  });
  const payload = await run(fragment, answers, tell);
  assert.doesNotMatch(JSON.stringify(posts), secret);
  return { payload, reads, posts };
}

async function get(code, format = "") {
  let response;
  await handler({ method: "GET", url: "/api/agent?c=" + code + "&f=" + format },
    { setHeader() {}, end(body) { response = { status: this.statusCode, body }; } });
  return response;
}

test("A saved v6 profile can still move a former Smooth result with a four-point lead", () => {
  const old = "70bngnndbdabaabaadabcdabaaababb";
  const current = agent.encode(agent.decode(old));
  const data = encode({
    v: 1, weights: { quiz: 5, github: 10 },
    github: { state: "read", scores: { hot: 10, slop: 1, sre: 1, adult: 1 } },
    combined: { hot: 8, slop: 2, sre: 3, adult: 4 },
  });
  assert.equal(agent.fromCode(old + "~" + data).id, "hot");
  assert.equal(agent.fromCode(current + "~" + data), null);
});
test("A fresh agent link blends both accounts once and replays the same cards without identifiers", async () => {
  const start = (await get(base)).body;
  assert.ok(start.includes("history.replaceState") && start.indexOf("history.replaceState") < start.indexOf('import("/agent-profile.js")'));
  const { payload, reads, posts } = await play("github=fixture-gh&x=fixture_x");
  assert.deepEqual(reads, [["gh1", "fixture-gh"], ["x2p", "fixture_x"]]);
  assert.deepEqual(posts.map(p => p.url), ["/api/profile", "/api/portrait", "/api/portrait"]);
  assert.deepEqual(posts[0].body.quiz, agent.fromCode(base).points);
  assert.doesNotMatch(JSON.stringify(decode(payload)), secret);
  const code = base + "~" + payload;
  const report = agent.fromCode(code);
  assert.equal(report.quiz.id, "sre");
  assert.equal(report.id, "adult");
  assert.equal(report.profileView.stamp, "QUIZ + GITHUB + X");
  assert.equal(report.evidence.story, story);
  assert.deepEqual(report.evidence.portrait, portrait);
  const { body, status } = await get(code);
  assert.equal(status, 200);
  assert.doesNotMatch(body, secret);
  assert.doesNotMatch(body, /agent-profile\.js/);
  assert.match(body, /The quiz alone gave you SRE/);
  assert.match(body, /QUIZ \+ GITHUB \+ X/);
  assert.ok(body.includes("/a/" + code + "/og.png"));
  for (const [format, size] of Object.entries(card.sizes)) {
    const png = await get(code, format);
    assert.equal(png.status, 200);
    assert.equal(png.body.subarray(1, 4).toString(), "PNG");
    assert.deepEqual([png.body.readUInt32BE(16), png.body.readUInt32BE(20)], size);
  }
});

test("One valid source survives a missing or failed peer and the original agent line wins", async () => {
  const tell = "They wrote the rollback script during the product demo.";
  const code = agent.encode({ ...agent.decode(base), tell });
  for (const [fragment, fail, stamp] of [
    ["x=fixture_x", null, "QUIZ + X"], ["github=fixture-gh", null, "QUIZ + GITHUB"],
    ["github=fixture-gh&x=fixture_x", "github", "QUIZ + X"],
    ["github=fixture-gh&x=fixture_x", "x", "QUIZ + GITHUB"],
  ]) {
    const { payload, posts } = await play(fragment, { fail, tell: true, echo: true });
    assert.equal(posts.length, 2);
    assert.equal(decode(payload).story, undefined);
    assert.equal(decode(payload).portrait, undefined);
    const report = agent.fromCode(code + "~" + payload);
    assert.equal(report.profileView.stamp, stamp);
    assert.equal(report.tell, tell);
  }
});

test("Only the fresh agent visit signs preview, save and native share with the submitted handle", async () => {
  const { parseHTML } = require("linkedom");
  const { payload } = await play("github=fixture-gh&x=fixture_x");
  const history = {
    state: null,
    replaceState(state, _, path) {
      assert.doesNotMatch(path, secret);
      this.state = state;
      this.path = path;
    },
  };
  const flush = () => new Promise(resolve => setImmediate(resolve));
  async function visit(code, hash = "", result = null) {
    const { document, CustomEvent } = parseHTML((await get(code)).body);
    const shared = [], urls = new Map();
    const create = document.createElement.bind(document);
    document.fonts = { load: async () => {} };
    document.createElement = tag => {
      if (tag !== "canvas") return create(tag);
      const lines = [];
      return {
        getContext: () => ({
          drawImage() {}, save() {}, restore() {}, fillRect() {},
          getImageData: () => ({ data: [0, 0, 0, 255] }),
          measureText: () => ({ width: 400 }), fillText: line => lines.push(line),
        }),
        toBlob: done => done(new Blob(lines, { type: "image/png" })),
      };
    };
    for (const img of document.querySelectorAll(".deck img")) img.decode = async () => {};
    const context = {
      document, CustomEvent, history, URLSearchParams, File, setTimeout, clearTimeout, AbortController,
      location: { hash, pathname: "/a/" + code, reload() { history.reloaded = true; } },
      URL: { createObjectURL(blob) { const url = "blob:" + urls.size; urls.set(url, blob); return url; } },
      navigator: { canShare: () => true, share: async ({ files }) => shared.push(await files[0].text()) },
      fetch: async url => ({
        ok: true, headers: new Headers({ "Content-Type": "image/png" }),
        blob: async () => urls.get(url) || new Blob(["original"]),
      }),
      readers: Promise.resolve({ default: async () => result }),
    };
    for (const script of document.querySelectorAll("script"))
      runInNewContext(script.textContent.replace('import("/agent-profile.js")', "readers"), context);
    await flush();
    return { document, shared };
  }
  await visit(base, "#github=fixture-gh&x=fixture_x", payload);
  assert.ok(history.reloaded);
  assert.equal(history.path, "/a/" + base + "~" + payload);
  const { document, shared } = await visit(base + "~" + payload);
  assert.equal(history.state, null);
  for (const figure of document.querySelectorAll(".deck figure")) {
    const img = figure.querySelector("img");
    assert.equal(img.src, figure.querySelector("a").href);
    assert.equal(img.src, document.querySelector("a[download]").href);
    await document.getElementById("share").onclick();
    if (["match", "cofounder"].includes(figure.dataset.format)) {
      assert.equal(shared.at(-1), "original");
    } else {
      assert.match(img.alt, /^@fixture_x\. /);
      assert.match(shared.at(-1), /@fixture_x$/);
    }
    document.querySelector('[aria-label="Next card"]').click();
    await flush();
  }
  const replay = await visit(base + "~" + payload);
  assert.doesNotMatch(replay.document.querySelector(".deck img").alt, secret);
  const fallback = await visit(base, "#github=fixture-gh&x=unknown");
  assert.match(fallback.document.querySelector(".deck img").alt, /^@fixture-gh\. /);
});

test("Unknown, duplicate or invalid handles never trigger a lookup, and outages leave the quiz intact", async () => {
  for (const fragment of ["", "github=a&github=b&x=unknown", "github=--bad&x=x.com/name/status/4"]) {
    assert.deepEqual(await play(fragment), { reads: [], posts: [], payload: null });
  }
  assert.equal((await play("github=fixture-gh", { fail: "github" })).posts.length, 0);
  assert.equal((await play("x=fixture_x", { fail: "score" })).payload, null);
  assert.equal(agent.fromCode(base).id, "sre");
});

test("A public result rejects malformed scores, unsupported copy and changes to a protected quiz winner", async () => {
  const data = decode((await play("github=fixture-gh")).payload);
  for (const invalid of [
    { ...data, handle: "fixture-gh" }, { ...data, weights: undefined },
    { ...data, combined: { ...data.combined, hot: 10 } },
    { ...data, github: { ...data.github, name: "fixture-gh" } },
    { ...data, scene: "beer" }, { ...data, story: "You shared @fixture_x." },
    { ...data, portrait: ["A line", "<script>alert(1)</script>"] },
  ]) assert.equal(agent.fromCode(base + "~" + encode(invalid)), null);
  const strong = "73agngnbadbaaabaacabddabaaabaaa";
  const quiz = game.profileQuizPoints(agent.fromCode(strong).points);
  const combined = game.combineProfile({ quiz, github: points }, data.weights);
  assert.equal(agent.fromCode(strong + "~" + encode({ ...data, combined, story: undefined, scene: undefined })), null);
  for (const bad of ["", "!bad", "a".repeat(1601), encode(data) + "~extra"]) {
    assert.equal((await get(base + "~" + bad)).status, 404);
  }
});
