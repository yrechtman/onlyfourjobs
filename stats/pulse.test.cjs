const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { PGlite } = require("@electric-sql/pglite");
const { parseHTML } = require("linkedom");
const { probe } = require("./smoke.cjs");
const { hourly, budgets, summarize, alerts } = require("./pulse.cjs");
const { render } = require("./pulse-html.cjs");

test("Hourly buckets include idle hours, respect cutoffs and count a share once per play", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  for (const file of ["schema", "tracking", "work-limit", "profile-limit", "github-limit", "x-limit"])
    await db.exec(fs.readFileSync(__dirname + "/" + file + ".sql", "utf8"));
  await db.exec(`INSERT INTO quiz.runs
    SELECT gen_random_uuid(), now()-age, 1, 4, 14, 90, '[]', 0, 0, 'hot', 'adult',
    '{}', true, 0, 3, false, false, null FROM unnest(ARRAY[
      interval '3 minutes', interval '15 minutes', interval '23 hours',
      interval '24 hours', interval '168 hours']) AS age`);
  const result = summarize((await db.query(hourly)).rows);
  assert.equal(result.hour.mature, 1);
  assert.equal(result.hour.finishes, 2);
  assert.equal(result.day.shares, 3);
  assert.equal(result.previous.plays, 1);
  assert.equal(result.week.hot, 4);
  assert.deepEqual(result.chart, [1, ...Array(22).fill(0), 2]);
  await db.exec("UPDATE quiz.x_pilot SET attempts=850");
  const limits = (await db.query(budgets)).rows;
  assert.deepEqual(limits.map(x => x.used), [0, 0, 0, 850]);
  assert.deepEqual(limits.map(x => x.cap), [30000, 10000, 60000, 1000]);
  assert.deepEqual(alerts({ limits, checks: [] }), ["X pilot lifetime limit at least 80% used"]);
});

test("Healthy idle periods stay quiet and failure signals remain separate", () => {
  const usage = summarize([]);
  const data = { usage, limits: [], checks: [] };
  assert.deepEqual(alerts(data), []);
  Object.assign(usage.hour, { plays: 100, faults: 5, mature: 15 });
  usage.day.plays = 200;
  assert.equal(alerts(data).length, 3);
  assert.equal(alerts({ usage: null, checks: [{name:"Database", error:"Unavailable"}],
    limits: [{name:"Profile", used:80, cap:100}] }).length, 2);
});

test("Dashboard switches ranges and never reports zero usage for an unavailable database", () => {
  const usage = summarize([]);
  Object.assign(usage.day, { starts: 4, finishes: 3 });
  for (const data of [usage, null]) {
    const html = render({ time: new Date(), usage: data, checks: [], alerts: [], limits: [] });
    const { document } = parseHTML(html);
    const location = { hash: "" }, window = {};
    require("node:vm").runInNewContext(document.querySelector("script").textContent,
      { document, window, location, setInterval() {} });
    const totals = document.getElementById("totals");
    if (!data) {
      assert.match(totals.textContent, /unavailable/);
      continue;
    }
    assert.match(totals.textContent, /75.0%/);
    location.hash = "#hour";
    window.onhashchange();
    assert.doesNotMatch(totals.textContent, /75.0%/);
    assert.equal(document.querySelector('[aria-pressed="true"]').dataset.range, "hour");
  }
});

test("Read-only smoke checks catch a tiled preview, a broken API and a timeout", async () => {
  const page = '<title>Only Four Jobs</title><main id="stage"></main>' +
    '<script>window.startQuizStats = function(){return "/api/runs"}</script>' +
    '<meta property="og:image" content="https://onlyfourjobs.com/assets/only-four-jobs-aaaaaaaaaaaa.png">'.repeat(2);
  const checks = await probe(async url => {
    if (url.endsWith("/play")) return new Response("", { status: 404 });
    if (url.endsWith("/mcp")) throw new DOMException("Timed out", "TimeoutError");
    if (url.endsWith("/api/runs")) return new Response("", { status: 503 });
    return new Response(page);
  });
  assert.deepEqual(checks.map(x => x.error), ["Preview metadata", "HTTP 404",
    "Expected image/webp", "Unexpected HTTP 503", "Timeout"]);
});

test("Older tabs need both a working preview and a downloadable poster", async () => {
  for (const status of [200, 404]) {
    const checks = await probe(async (url, init) => {
      if (init.method !== "HEAD") return new Response(null, { status: 503 });
      const preview = url.endsWith(".webp");
      return new Response(null, { status: preview ? 200 : status,
        headers: { "content-type": preview ? "image/webp" : "image/png" } });
    });
    const error = checks.find(c => c.name === "Older quiz tabs").error;
    assert.equal(error, status === 200 ? null : "hot-person-4626e6fa8344.png HTTP 404");
  }
});

test("Chat probe rejects a homepage alias or a different image at the advertised URL", async () => {
  const html = fs.readFileSync("dist/web/play.html", "utf8");
  // Local builds omit analytics unless production tracking is enabled.
  const page = html.replace(/<script>[\s\S]*?<\/script>/,
    '<script>window.startQuizStats = function(){return "/api/runs"}</script>');
  async function check(body, wrongImage = false) {
    const results = await probe(async url => {
      const path = new URL(url).pathname;
      if (path === "/play") return new Response(body);
      if (path.startsWith("/assets/"))
        return new Response(fs.readFileSync("dist/web" + (wrongImage ? "/og.png" : path)));
      return new Response("", { status: 503 });
    });
    return results.find(c => c.name === "Chat preview").error;
  }
  assert.equal(await check(page), null);
  assert.equal(await check(page.replace('rel="canonical" href="https://onlyfourjobs.com/play"',
    'rel="canonical" href="https://onlyfourjobs.com/"')), "Preview metadata");
  assert.equal(await check(page, true), "Preview mismatch");
});
