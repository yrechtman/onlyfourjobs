const { createHmac } = require("node:crypto");
const { ipAddress, getCache } = require("@vercel/functions");
// Only a full pilot sets this shared hint. Postgres always enforces the cap.
const capacityKey = "onlyfourjobs:x-pilot:1000:full";
const { getVercelOidcTokenSync } = require("@vercel/functions/oidc");
const { analyzePosts } = require("../stats/x-model.cjs");
const { timeline } = require("../stats/x-timeline.cjs");
const database = require("../stats/database.cjs");
const { readX } = require("../stats/x-read.cjs");
const { extractSignals } = require("../stats/x-signals.cjs");
module.exports = async function x(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  function end(code, body) {
    res.statusCode = code;
    if (body) res.setHeader("Content-Type", "application/json");
    res.end(body ? JSON.stringify(body) : undefined);
  }
  if (req.method === "GET") {
    const env = process.env;
    let available = env.X_PILOT === "1" && env.VERCEL_ENV === "production" &&
      !!env.X_BEARER_TOKEN && !!env.DATABASE_URL;
    if (available) {
      try {
        available = !(await getCache().get(capacityKey));
      } catch { /* The actual lookup still goes through the quota check. */ }
    }
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=30");
    return end(200, { available });
  }
  if (req.method !== "POST") return end(405);
  if (
    req.headers.origin !== "https://onlyfourjobs.com" ||
    req.headers["sec-fetch-site"] !== "same-origin"
  )
    return end(403);
  if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] || ""))
    return end(415);
  if (Number(req.headers["content-length"]) > 400) return end(413);
  let input;
  try {
    input = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    if (
      !input ||
      Object.keys(input).sort().join() !== "consent,handle,visit" ||
      !["x-ai-v1", "x-ai-v2"].includes(input.consent) ||
      typeof input.handle !== "string" ||
      !/^[a-z0-9_]{1,15}$/i.test(input.handle) ||
      typeof input.visit !== "string" ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(input.visit)
    )
      return end(400);
  } catch {
    return end(400);
  }
  const {
    X_BEARER_TOKEN: token,
    X_PILOT,
    VERCEL_ENV,
    DATABASE_URL,
  } = process.env;
  if (!token || X_PILOT !== "1" || VERCEL_ENV !== "production" || !DATABASE_URL)
    return end(503);
  try {
    const ip =
      ipAddress(new Headers(req.headers)) ||
      req.headers["x-vercel-forwarded-for"]?.split(",")[0];
    if (!ip) return end(503);
    const key = (value) =>
      createHmac("sha256", DATABASE_URL)
        .update(value)
        .digest("hex")
        .slice(0, 32);
    const db = database();
    const { rows } = await db.query(
      "SELECT quiz.reserve_x_read($1,$2) AS status",
      [key("ip:" + ip), key("visit:" + input.visit)],
    );
    const status = rows[0]?.status;
    if (status === "limited") return end(429);
    if (status === "full") {
      try {
        await getCache().set(capacityKey, true, { ttl: 86400 });
      } catch { /* Keep returning 410 if the cache is down. */ }
      return end(410);
    }
    if (status !== "ok") return end(503);
    // Keep the original 10-post contract for tabs opened before this release.
    const expanded = input.consent === "x-ai-v2";
    const analyze = expanded ? timeline : analyzePosts;
    // One profile (PROFILE=1): numeric features from the same scrubbed sample,
    // in parallel with the card. One X fetch, one reservation. A failed
    // extraction never touches the card. Taste and the rubric stay server-side.
    const profiled = expanded && process.env.PROFILE === "1";
    let extracting = null;
    let result;
    try {
      result = await readX(
        input.handle,
        token,
        fetch,
        (items) => {
          const oidc = getVercelOidcTokenSync();
          if (profiled)
            extracting = extractSignals(items, oidc).catch(() => null);
          return analyze(items, input.handle, oidc);
        },
        expanded ? 25 : 10,
      );
    } catch {
      await db.query("SELECT quiz.pause_x_reads()");
      return end(503);
    }
    if (!result || (!expanded && !result.total)) return end(404);
    const signals = extracting && (await extracting);
    const numeric = signals
      ? { signals: { version: signals.version, counts: signals.counts, axes: signals.axes } }
      : {};
    return end(200, expanded ? { ...result, version: 2, ...numeric } : result);
  } catch {
    return end(503);
  }
};
