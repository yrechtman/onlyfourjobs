const { createHmac } = require("node:crypto");
const { ipAddress } = require("@vercel/functions");
const { getVercelOidcTokenSync } = require("@vercel/functions/oidc");
const { input, analyze } = require("../stats/profile-model.cjs");
const database = require("../stats/database.cjs");
// Combined profile scoring. Numbers and source states only. Nothing here is stored.
module.exports = async function profile(req, res) {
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
  if (Number(req.headers["content-length"]) > 2000) return end(413);
  let sent;
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    if (Buffer.byteLength(JSON.stringify(body)) > 2000) return end(413);
    sent = input(body);
  } catch {
    return end(400);
  }
  if (!sent) return end(400);
  // A disabled build must also stop old tabs before identity, quota or inference.
  if (process.env.PROFILE !== "1" || process.env.VERCEL_ENV !== "production" || !process.env.DATABASE_URL)
    return end(503);
  let stage = "identity";
  try {
    const token = getVercelOidcTokenSync();
    const ip =
      ipAddress(new Headers(req.headers)) ||
      req.headers["x-vercel-forwarded-for"]?.split(",")[0];
    if (!ip) {
      console.warn("profile_network_missing");
      return end(503);
    }
    stage = "quota";
    const bucket = createHmac("sha256", process.env.DATABASE_URL)
      .update("profile:" + Math.floor(Date.now() / 600000) + ":" + ip)
      .digest("hex")
      .slice(0, 32);
    const { rows } = await database().query(
      "SELECT quiz.reserve_profile_read($1) AS allowed",
      [bucket],
    );
    if (!rows[0]?.allowed) return end(429);
    stage = "model";
    const read = await analyze(sent, token);
    if (!read) return end(204);
    return end(200, read);
  } catch (e) {
    console.warn(
      /^gateway_\d{3}$/.test(e.message)
        ? e.message
        : "profile_" + stage + "_unavailable",
    );
    return end(503);
  }
};
