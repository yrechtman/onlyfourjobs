const database = require("../stats/database.cjs");
const { snapshot, insert } = require("../stats/record.cjs");

function browserFault(body) {
  const detail = body.faultDetail;
  if (!body.fault || !detail) return;
  const { kind, build, line, column } = detail;
  const position = n => Number.isInteger(n) && n >= 0 && n <= 1000000;
  if (!["error", "promise", "card"].includes(kind) ||
      !(build === null || (typeof build === "string" && /^[a-f0-9]{12}$/.test(build))) ||
      !position(line) || !position(column)) return;
  console.warn("quiz_browser_fault " + JSON.stringify({
    kind, build, line, column, depth: body.path.length, revealed: body.seen,
  }));
}

module.exports = async function runs(req, res) {
  const end = (code) => {
    res.statusCode = code;
    res.end();
  };
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return end(405);
  }
  if (
    req.headers["sec-fetch-site"] &&
    req.headers["sec-fetch-site"] !== "same-origin"
  )
    return end(403);
  if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] || ""))
    return end(415);
  if (Number(req.headers["content-length"]) > 2048) return end(413);
  let body, values;
  try {
    body = req.body;
    if (body === undefined) {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 2048) return end(413);
        chunks.push(chunk);
      }
      body = Buffer.concat(chunks).toString();
    }
    if (typeof body === "string") body = JSON.parse(body);
    if (Buffer.byteLength(JSON.stringify(body)) > 2048) return end(413);
    values = snapshot(body);
  } catch {
    return end(400);
  }
  if (!values) return end(400);
  try {
    await database().query(insert, values);
    browserFault(body);
    return end(204);
  } catch {
    console.warn("quiz_write_failed");
    return end(503);
  }
};
