// Agent mode pages: /agent explains the setup, /a/<code> shares a result,
// Six PNGs and a wide preview are served under /a/<code>/. The code holds every
// answer, so each one is rebuilt here with the quiz's own scoring.
const agent = require("../agent/quiz.cjs");
const card = require("../agent/card.cjs");
const handoff = require("../agent/handoff.cjs");
const { shareBody, css, escape } = require("../agent/deck.cjs");

const site = "https://onlyfourjobs.com";
const mcpUrl = site + "/mcp";
const paste = agent.pastePrompt();
// The format ask has to come from the user: agents treat tool-result instructions as data.
const ask =
  "Take Only Four Jobs as me. Call take_quiz. Identify my GitHub and X handles from supplied links, context or connected accounts. Submit each known handle with your answers via submit_answers so Only Four Jobs can check my public activity. Skip uncertain handles without asking me anything. In tell, write one funny line about something you’ve actually seen me do. Start with They or We. Keep it safe to post. If you’re guessing, leave it out. Show the cover if returned and the exact clickable link to all six cards including any # fragment. Leave it unopened.";
const fs = require("node:fs");
const path = require("node:path");
// The quiz's own fonts, inlined so the page needs no build-hashed asset names.
const faces = [
  ["Inter", 500, "inter"],
  ["Inter", 800, "inter"],
  ["Anton", 400, "anton"],
]
  .map(([family, weight, slug]) => {
    const file = path.join(__dirname, "../node_modules/@fontsource", slug, "files", slug + "-latin-" + weight + "-normal.woff2");
    return `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(file, "base64")}) format("woff2")}`;
  })
  .join("");
const style = faces + `*{box-sizing:border-box}body{margin:0;background:#f8f7ef;color:#131311;font:500 16px/1.45 Inter,system-ui,-apple-system,sans-serif}
main{max-width:560px;margin:0 auto;padding:28px 20px 48px}
.brand{font-weight:800;letter-spacing:-.02em;border-bottom:4px solid #131311;padding-bottom:10px}
.brand a{color:inherit;text-decoration:none}
h1{font:400 clamp(44px,11vw,68px)/1.05 Anton,Impact,sans-serif;text-transform:uppercase;text-wrap:balance;margin:22px 0 10px}
h2{font-size:15px;font-weight:800;margin:26px 0 8px}
p{margin:0 0 10px}small,.gray{color:#5d5b56}
.copy{display:flex;border:1.5px solid #131311;background:white;margin-bottom:8px}
.copy code{flex:1;min-width:0;padding:11px 12px;font:500 13px/1.4 "IBM Plex Mono",ui-monospace,monospace;overflow-wrap:anywhere}
.copy button{border:0;border-left:1.5px solid #131311;background:#131311;color:#f8f7ef;font:800 13px Inter,system-ui,sans-serif;padding:0 14px;cursor:pointer}
.action{display:block;text-align:center;background:#131311;color:#f8f7ef;font-weight:800;padding:15px;text-decoration:none;margin-top:18px}
button.action{width:100%;border:0;font:800 17px Inter,system-ui,sans-serif;cursor:pointer}
button.agent-action{background:#1145f4}
.return{display:block;text-align:center;color:inherit;margin-top:26px;padding:12px 0;text-underline-offset:3px}
.notice{margin:12px 0 30px;font-size:14px;color:#5d5b56}
details{margin-top:26px;border-top:1px solid #c9c7bd;padding-top:14px}
summary{font-weight:800;cursor:pointer}
details h2{margin-top:16px}
ul.errors{padding-left:20px}
img{display:block;width:100%;height:auto;margin-top:18px}main>img:first-child{margin-top:0}`;

function copyBox(value) {
  return `<div class="copy"><code>${escape(value)}</code><button type="button" data-copy="${escape(value)}">Copy</button></div>`;
}
function promptButton() {
  return `<button type="button" class="action agent-action" title="Copy the prompt for your agent" aria-live="polite" data-copy="${escape(paste)}" data-done="Copied. Now paste it into your agent.">Make your agent do it</button>`;
}
// Small buttons flash "Copied". The big one says what to do next and keeps saying it.
const script = `<script>
document.addEventListener("click", async function (event) {
  const button = event.target.closest("[data-copy]");
  if (!button) return;
  const field = document.getElementById("manual-copy");
  try {
    await navigator.clipboard.writeText(button.dataset.copy);
    field?.remove();
    button.textContent = button.dataset.done || "Copied";
    if (!button.dataset.done) setTimeout(() => { button.textContent = "Copy"; }, 1500);
  } catch {
    const box = field || document.createElement("textarea");
    box.id = "manual-copy";
    box.readOnly = true;
    box.rows = 6;
    box.style.width = "100%";
    box.setAttribute("aria-label", "Select and copy this text");
    box.value = button.dataset.copy;
    (button.closest(".copy") || button).after(box);
    button.textContent = "Select and copy below";
    box.focus();
    box.select();
  }
});
</script>`;

function page({ title, description, image, url, body, brand = true }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)}</title><meta name="description" content="${escape(description)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="canonical" href="${escape(url)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Only Four Jobs">
<meta property="og:url" content="${escape(url)}"><meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}"><meta property="og:image" content="${escape(image)}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@yrechtman">
<meta name="twitter:title" content="${escape(title)}"><meta name="twitter:description" content="${escape(description)}">
<meta name="twitter:image" content="${escape(image)}"><style>${style}${brand ? "" : css}</style></head>
<body><main${brand ? "" : ' class="result"'}>${brand ? '<div class="brand"><a href="/">ONLY FOUR JOBS</a></div>' : ""}${body}</main>${script}</body></html>`;
}

function setup() {
  // One command: the server only lives for this run, and its tools are pre-approved.
  const oneCommand =
    "claude --mcp-config '" +
    JSON.stringify({ mcpServers: { onlyfourjobs: { type: "http", url: mcpUrl } } }) +
    "' --allowedTools mcp__onlyfourjobs " +
    JSON.stringify(ask);
  return page({
    title: "Only Four Jobs: make your agent do it",
    description: "Skip the quiz. Your agent has seen how you work. Let it answer for you.",
    image: site + "/og.png",
    url: site + "/agent",
    body: `<h1>How well does your agent know you?</h1>
<p>Paste the prompt into ChatGPT, Claude or your usual agent. It’ll answer as you and send a link. Open it and we’ll check your GitHub and X for your six cards.</p>
${promptButton()}
<p class="notice">${escape(agent.shareNotice)}</p>
<details><summary>Run once in Claude Code</summary>
${copyBox(oneCommand)}
<p><small>This approves the two quiz tools for one run.</small></p>
</details>
<details><summary>Connect via MCP</summary>
<h2>Claude Code</h2>${copyBox("claude mcp add --transport http onlyfourjobs " + mcpUrl)}
<h2>Claude, ChatGPT, Cursor or anything else</h2><p class="gray">Add a custom connector or MCP server with this URL.</p>${copyBox(mcpUrl)}
<h2>Then ask it</h2>${copyBox(ask)}
</details>
<a class="return" href="/">Take the quiz yourself</a>`,
  });
}

// A pasted-prompt link the quiz can't score. Say what's off, in plain words.
function mistake(errors) {
  return page({
    title: "Only Four Jobs: that link didn't work",
    description: "Your agent's link had a mistake.",
    image: site + "/og.png",
    url: site + "/agent",
    body: `<h1>Your agent fumbled the link.</h1>
<p>Send these errors to your agent for a new link.</p>
<ul class="errors">${errors.map((e) => "<li>" + escape(e) + "</li>").join("")}</ul>
${promptButton()}`,
  });
}

function share(r) {
  const url = site + "/a/" + r.code;
  const verdict = r.id === "smooth" ? "Smooth" : r.title;
  return page({
    title: "My agent says I'm " + (r.id === "adult" || r.id === "sre" ? "an " : r.id === "smooth" ? "" : "a ") + verdict,
    description: r.tell ? r.agentName + " on me — “" + r.tell + "”" : r.agentName + " took Only Four Jobs for me. " + card.caption(r),
    image: url + "/" + card.imagePath("og"),
    url,
    brand: false,
    body: shareBody(r, promptButton()) + handoff(agent, r),
  });
}

module.exports = async function agentPage(req, res) {
  const { searchParams } = new URL(req.url, site);
  const code = searchParams.get("c");
  const format = searchParams.get("f");
  function send(status, type, body, cache) {
    res.statusCode = status;
    res.setHeader("Content-Type", type);
    res.setHeader("Cache-Control", cache);
    res.end(body);
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return send(405, "text/plain", "", "no-store");
  }
  // The output depends only on the code, so the CDN can keep it.
  const imageCache = "public, max-age=0, s-maxage=86400, must-revalidate";
  if (!code) return send(200, "text/html; charset=utf-8", setup(), "public, max-age=300, s-maxage=86400");
  // A link from the pasted prompt: /a/new?monday=b&... Agents sometimes rename
  // "new", so any answers in the query count. Score it, then send it to its code.
  if (!format && (code === "new" || searchParams.has("monday"))) {
    res.setHeader("X-Robots-Tag", "noindex");
    res.setHeader("Referrer-Policy", "no-referrer");
    const answers = agent.fromQuery(searchParams);
    // A malformed optional caption must never block or change valid picks.
    if (answers.tell !== undefined && !agent.validTell(answers.tell)) delete answers.tell;
    const errors = agent.check(answers);
    if (errors.length) return send(400, "text/html; charset=utf-8", mistake(errors), "no-store");
    // Pre-v4 pasted links did not include a quiz version.
    const r = agent.fromPaste(answers, searchParams.get("v"));
    if (req.method === "GET") {
      console.log("agent_result", r.id, answers.agent, "paste");
      require("../stats/agent-tracking.cjs")("paste", r);
    }
    res.setHeader("Location", "/a/" + r.code);
    return send(302, "text/plain; charset=utf-8", "", "no-store");
  }
  const r = agent.fromCode(code);
  res.setHeader("X-Robots-Tag", "noindex");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (!r) {
    if (format) return send(404, "text/plain; charset=utf-8", "No such result.", "public, max-age=300");
    return send(404, "text/html; charset=utf-8", mistake(["The result code is missing or incomplete."]), "no-store");
  }
  if (format) {
    if (!Object.hasOwn(card.sizes, format))
      return send(404, "text/plain; charset=utf-8", "No such card.", "no-store");
    return send(200, "image/png", card.png(r, format), imageCache);
  }
  return send(200, "text/html; charset=utf-8", share(r), "public, max-age=0, s-maxage=3600, must-revalidate");
};
