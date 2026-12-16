const { createHmac } = require("node:crypto");
const { ipAddress } = require("@vercel/functions");
const { sample, analyze } = require("../stats/github-model.cjs");
const database = require("../stats/database.cjs");
module.exports = async function github(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  function end(code, body) {
    res.statusCode = code;
    if (body) res.setHeader("Content-Type", "application/json");
    res.end(body ? JSON.stringify(body) : undefined);
  }
  if (req.method !== "POST") return end(405);
  if (
    req.headers["sec-fetch-site"] !== "same-origin" ||
    ![
      "https://onlyfourjobs.com",
      "https://www.onlyfourjobs.com",
      "https://onlyfourjobs.vercel.app",
    ].includes(req.headers.origin)
  )
    return end(403);
  if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] || ""))
    return end(415);
  if (Number(req.headers["content-length"]) > 5000) return end(413);
  let input;
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    if (Buffer.byteLength(JSON.stringify(body)) > 5000) return end(413);
    input = sample(body);
  } catch {
    return end(400);
  }
  if (!input) return end(400);
  const token = process.env.VERCEL_OIDC_TOKEN;
  if (
    !token ||
    !process.env.DATABASE_URL ||
    process.env.VERCEL_ENV !== "production"
  )
    return end(503);
  try {
    const ip = ipAddress(new Headers(req.headers));
    if (!ip) return end(503);
    const bucket = createHmac("sha256", process.env.DATABASE_URL)
      .update(Math.floor(Date.now() / 600000) + ":" + ip)
      .digest("hex")
      .slice(0, 32);
    const { rows } = await database().query(
      "SELECT quiz.reserve_github_read($1) AS allowed",
      [bucket],
    );
    if (!rows[0]?.allowed) return end(429);
    const read = await analyze(input, token);
    if (!read) return end(204);
    return end(200, read);
  } catch (e) {
    console.warn(
      /^gateway_\d{3}$/.test(e.message) ? e.message : "github_read_unavailable",
    );
    return end(503);
  }
};
