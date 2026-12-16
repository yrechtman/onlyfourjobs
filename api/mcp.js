// Agent mode over MCP (Streamable HTTP, stateless, JSON responses).
// Two tools: get the week as text, then submit answers for a scored card.
// No model calls, no storage, no auth. The answers live in the share code.
const agent = require("../agent/quiz.cjs");
const card = require("../agent/card.cjs");

const versions = ["2025-06-18", "2025-03-26", "2024-11-05"];
const instructions = `Only Four Jobs is a startup personality quiz. In agent mode you take it for your user: call take_quiz, answer every round as your user would actually behave, then call submit_answers. Judge them by how they work with you, not by how they'd like to be seen. No flattery.`;

const tools = [
  {
    name: "take_quiz",
    title: "Take Only Four Jobs for your user",
    description:
      "Returns launch week as text: every round and its options. Answer as your user, without asking them, then call submit_answers.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "submit_answers",
    title: "Score the quiz and make the card",
    description:
      "Scores your answers with the quiz's own rules and returns the result, a shareable card image and a share link.",
    inputSchema: agent.schema,
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
];

function base(req) {
  if (process.env.VERCEL_ENV === "production") return "https://onlyfourjobs.com";
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "");
  return /^[a-z0-9.-]+(:\d+)?$/i.test(host)
    ? (/^localhost|^127\./.test(host) ? "http://" : "https://") + host
    : "https://onlyfourjobs.com";
}

// What the agent shows its user. The card carries the result; the agent adds the receipt.
function summary(r, root) {
  const share = root + "/a/" + r.code;
  const png = share + "/card.png";
  const roles = { hot: "Hot Person", slop: "Slop Cannon", sre: "SRE", adult: "Adult" };
  return [
    "Result: " + r.title + (r.id === "smooth" ? "" : " (" + r.subtype + ")"),
    r.mix,
    "Points: " +
      Object.entries(r.points)
        .map(([k, n]) => roles[k] + " " + n)
        .join(", "),
    "The read: " + r.core,
    "From the week: " + r.receipts.join(" / "),
    "Blind spot: " + r.blind + (r.experiment ? " Try: " + r.experiment : ""),
    "Match: " + r.comp.name + " (" + r.comp.from + ")",
    "",
    "Card image: " + png,
    "Share link: " + share,
    "",
    "Now reply to your user. Keep the whole reply under 80 words: it should read like a screenshot, not a report. Don't list your answers or the points.",
    "1. Show the card. Embed the image with markdown, ![Only Four Jobs card](" +
      png +
      "), if your interface renders images. If you can write files, also save it as onlyfourjobs.png.",
    "2. One line with the result. Then one line with the specific habit of theirs that gave it away, the thing they keep asking you for. Keep it to work habits: no names, companies, clients, money or anything private. Roast a little. No flattery.",
    "3. If you knew too little about them to be sure, say so in a few words.",
    "4. The share link, and that they can take it themselves at " +
      root +
      " to see if they agree with you.",
  ].join("\n");
}

function call(name, args, root) {
  if (name === "take_quiz")
    return { content: [{ type: "text", text: agent.questionnaire() }] };
  if (name === "submit_answers") {
    const errors = agent.check(args);
    if (errors.length)
      return {
        isError: true,
        content: [
          { type: "text", text: "Fix these and call submit_answers again:\n- " + errors.join("\n- ") },
        ],
      };
    const r = agent.report(args);
    console.log("agent_result", r.id, args.agent);
    return {
      content: [
        { type: "text", text: summary(r, root) },
        { type: "image", data: card.png(r).toString("base64"), mimeType: "image/png" },
      ],
      structuredContent: {
        result: r.id,
        title: r.title,
        subtype: r.subtype,
        points: r.points,
        card: root + "/a/" + r.code + "/card.png",
        share: root + "/a/" + r.code,
      },
    };
  }
  return null;
}

function handle(message, root) {
  const { id, method, params } = message || {};
  const reply = (result) => ({ jsonrpc: "2.0", id, result });
  const fail = (code, msg) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message: msg } });
  if (!message || message.jsonrpc !== "2.0" || typeof method !== "string")
    return "result" in (message || {}) || "error" in (message || {})
      ? null
      : fail(-32600, "Invalid request");
  // Notifications get no reply.
  if (id === undefined) return null;
  if (method === "initialize") {
    const asked = params?.protocolVersion;
    return reply({
      protocolVersion: versions.includes(asked) ? asked : versions[0],
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "onlyfourjobs", title: "Only Four Jobs", version: "1.0.0" },
      instructions,
    });
  }
  if (method === "ping") return reply({});
  if (method === "tools/list") return reply({ tools });
  if (method === "tools/call") {
    const out = call(params?.name, params?.arguments ?? {}, root);
    return out ? reply(out) : fail(-32602, "Unknown tool: " + String(params?.name).slice(0, 40));
  }
  return fail(-32601, "Method not found");
}

module.exports = async function mcp(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Cache-Control", "no-store");
  function end(code, body) {
    res.statusCode = code;
    if (body !== undefined) res.setHeader("Content-Type", "application/json");
    res.end(body === undefined ? undefined : JSON.stringify(body));
  }
  if (req.method === "OPTIONS") return end(204);
  // Stateless: no server-sent event stream to open.
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    return end(405);
  }
  if (Number(req.headers["content-length"]) > 8000) return end(413);
  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    if (Buffer.byteLength(JSON.stringify(body ?? null)) > 8000) return end(413);
  } catch {
    return end(400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
  }
  const root = base(req);
  const batch = Array.isArray(body);
  const replies = (batch ? body : [body]).map((m) => handle(m, root)).filter(Boolean);
  if (!replies.length) return end(202);
  return end(200, batch ? replies : replies[0]);
};
module.exports.handle = handle;
