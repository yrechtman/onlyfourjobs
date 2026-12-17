// Agent mode over MCP (Streamable HTTP, stateless, JSON responses).
// Two tools: get the week as text, then submit answers for a scored deck.
// The answers live in the share code. Submission counts are separate from web plays.
const agent = require("../agent/quiz.cjs");
const card = require("../agent/card.cjs");

const versions = ["2025-06-18", "2025-03-26", "2024-11-05"];
const instructions = `Only Four Jobs is a startup personality quiz. Call take_quiz, identify your user's GitHub and X handles from supplied links, existing context or connected identities, then call submit_answers with their likely choices and each known handle. Omit uncertain handles and finish without questions. Only Four Jobs reads public activity when the user opens the link. Do not fetch activity yourself. Return the exact link including any # fragment and leave it unopened.`;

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
    title: "Score the quiz and make six cards",
    description:
      "Send answers, each known GitHub and X handle, and a funny one-liner in tell based on something you actually saw your human do. Omit tell if unsure. With handles, the user opens the returned link to score the full deck. Without handles, the six cards are ready immediately. " + agent.shareNotice,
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

// The personal observation is already on the card. Don't ask for a second one.
function summary(r, root, cards) {
  const share = root + "/a/" + r.code;
  const png = cards[0].url;
  const roles = { hot: "Hot Person", slop: "Slop Cannon", sre: "SRE", adult: "Adult" };
  // A template up top works better than rules at the end: real runs ignored
  // "under 80 words" and wrote 300-400 explaining every answer.
  return [
    "Reply to your user with exactly this shape and nothing else. Under 80 words. Don't explain your answers or list points unless they ask; if they ask why, then explain.",
    "",
    "![Only Four Jobs card](" + png + ")",
    "**" + r.title + ".** " + (r.id === "smooth" ? r.spreadLabel + "." : r.subtype),
    "<only if you knew too little about them to be sure: say so in a few words>",
    "[See all six cards and the scores](" + share + ")",
    agent.shareNotice,
    "",
    // Some clients keep only the text block, dropping both the PNG and structuredContent.
    r.tell
      ? "If images don't render, link to the PNG and quote the line below. Otherwise let the card deliver the joke.\n> " + r.tell
      : "If images don't render, link to the PNG.",
    "",
    "Always include the six-card link. Leave it unopened. No browser, downloads or file writes.",
    "",
    "For you, not to repeat:",
    "Result: " + r.title + (r.id === "smooth" ? "" : " (" + r.subtype + ")"),
    r.mix,
    "Points: " +
      Object.entries(r.points)
        .map(([k, n]) => roles[k] + " " + n)
        .join(", "),
    "The read: " + r.evidence.pick.headline + " " + r.evidence.story,
    "Blind spot: " + r.blind + (r.experiment ? " Try: " + r.experiment : ""),
    "Match: " + r.comp.name + " (" + r.comp.from + ")",
    ...cards.map(({label, url}) => label + ": " + url),
    "Share link: " + share,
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
    // Handles belong only to the first player link, never the encoded answer
    // set, agent tracking, image URLs or a provisional card shown in chat.
    const { github, x, ...answers } = args;
    const r = agent.report(answers);
    const share = root + "/a/" + r.code;
    console.log("agent_result", r.id, r.agent);
    require("../stats/agent-tracking.cjs")("mcp", r);
    if (answers.party && (github || x)) {
      const profiles = new URLSearchParams();
      if (github) profiles.set("github", github.replace(/^@/, ""));
      if (x) profiles.set("x", x.replace(/^@/, ""));
      const link = share + "#" + profiles;
      const text = [
        "Return this link exactly, including the # fragment. Leave it unopened. The site scores the profiles when the user opens it.",
        "[See my six cards and answers](" + link + ")",
        ...(r.tell ? [r.tell] : []),
        agent.shareNotice,
      ].join("\n");
      return {
        content: [{ type: "text", text }],
        structuredContent: { share: link, ...(r.tell ? { tell: r.tell } : {}) },
      };
    }
    const cards = card.deck(r).map(({ format, label, alt }) => ({
      format, label, alt, url: share + "/" + card.imagePath(format),
    }));
    const image = card.png(r).toString("base64");
    return {
      content: [
        { type: "text", text: summary(r, root, cards) },
        { type: "image", data: image, mimeType: "image/png" },
      ],
      structuredContent: {
        result: r.id,
        title: r.title,
        subtype: r.subtype,
        points: r.points,
        ...(r.tell ? { tell: r.tell } : {}),
        card: cards[0].url,
        cards,
        share,
      },
    };
  }
  return null;
}

function invalidRequest() {
  return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } };
}

function handle(message, root) {
  if (!message || typeof message !== "object" || Array.isArray(message))
    return invalidRequest();
  const { id, method, params } = message;
  if (message.jsonrpc !== "2.0" ||
      (id !== undefined && typeof id !== "string" && !Number.isSafeInteger(id)))
    return invalidRequest();
  if (method === undefined && id !== undefined &&
      (Object.hasOwn(message, "result") !== Object.hasOwn(message, "error")))
    return null; // A client response doesn't expect a reply.
  if (typeof method !== "string" || !method ||
      (params !== undefined && (!params || typeof params !== "object" || Array.isArray(params))))
    return invalidRequest();
  const reply = (result) => ({ jsonrpc: "2.0", id, result });
  const fail = (code, msg) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message: msg } });
  // Notifications get no reply.
  if (id === undefined) return null;
  if (method === "initialize") {
    const asked = params?.protocolVersion;
    return reply({
      protocolVersion: versions.includes(asked) ? asked : versions[0],
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "onlyfourjobs", title: "Only Four Jobs", version: "1.1.0" },
      instructions,
    });
  }
  if (method === "ping") return reply({});
  if (method === "tools/list") return reply({ tools });
  if (method === "tools/call") {
    if (typeof params?.name !== "string") return fail(-32602, "Invalid tool name");
    const out = call(params.name, params.arguments ?? {}, root);
    return out ? reply(out) : fail(-32602, "Unknown tool: " + params.name.slice(0, 40));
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
  if (batch && !body.length) return end(400, invalidRequest());
  // A single result includes a full-resolution, base64-encoded cover.
  // Bound the expensive work and response size before rendering any images.
  if (batch && (body.length > 32 || body.filter(m =>
    m?.method === "tools/call" && m.params?.name === "submit_answers" && m.id !== undefined
  ).length > 1)) return end(413, invalidRequest());
  const replies = (batch ? body : [body]).map((m) => handle(m, root)).filter(Boolean);
  if (!replies.length) return end(202);
  if (!batch && replies[0].error?.code === -32600) return end(400, replies[0]);
  return end(200, batch ? replies : replies[0]);
};
module.exports.handle = handle;
