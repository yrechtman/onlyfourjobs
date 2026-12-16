const database = require("../stats/database.cjs");
const { snapshot, insert } = require("../stats/record.cjs");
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
  let values;
  try {
    let body = req.body;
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
    return end(204);
  } catch {
    console.warn("quiz_write_failed");
    return end(503);
  }
};
