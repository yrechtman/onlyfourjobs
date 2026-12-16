// Agent mode pages: /agent explains the setup, /a/<code> shares a result,
// /a/<code>/card.png and /a/<code>/og.png are its images. The code holds every
// answer, so each one is rebuilt here with the quiz's own scoring.
const agent = require("../agent/quiz.cjs");
const card = require("../agent/card.cjs");

const site = "https://onlyfourjobs.com";
const mcpUrl = site + "/mcp";
const paste = agent.pastePrompt();
// The format ask has to come from the user: agents treat tool-result instructions as data.
const ask =
  "Take Only Four Jobs as me. Put one funny thing you’ve actually seen me do at work on the card in the tell field. Keep it safe to post. If you’re guessing, leave it out. Just show me the card and share link.";
const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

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
.brand{font-weight:800;letter-spacing:-.02em;border-bottom:4px solid #131311;padding-bottom:10px;display:flex;justify-content:space-between}
.brand a{color:inherit;text-decoration:none}
h1{font:400 44px/1 Anton,Impact,sans-serif;text-transform:uppercase;margin:22px 0 10px}
h2{font-size:15px;font-weight:800;margin:26px 0 8px}
p{margin:0 0 10px}small,.gray{color:#77756f}
.copy{display:flex;border:1.5px solid #131311;background:white;margin-bottom:8px}
.copy code{flex:1;min-width:0;padding:11px 12px;font:500 13px/1.4 "IBM Plex Mono",ui-monospace,monospace;overflow-wrap:anywhere}
.copy button{border:0;border-left:1.5px solid #131311;background:#131311;color:#f8f7ef;font:800 13px Inter,system-ui,sans-serif;padding:0 14px;cursor:pointer}
.action{display:block;text-align:center;background:#131311;color:#f8f7ef;font-weight:800;padding:15px;text-decoration:none;margin-top:18px}
.action.light{background:none;color:#131311;border:1.5px solid #131311;margin-top:10px}
button.action{width:100%;border:0;font:800 17px Inter,system-ui,sans-serif;cursor:pointer}
.hint{margin-top:8px;text-align:center}
.notice{margin-top:22px;font-size:14px}
details{margin-top:26px;border-top:1px solid #c9c7bd;padding-top:14px}
summary{font-weight:800;cursor:pointer}
details h2{margin-top:16px}
ul.errors{padding-left:20px}
img{display:block;width:100%;height:auto;margin-top:18px}main>img:first-child{margin-top:0}`;

function copyBox(value) {
  return `<div class="copy"><code>${escape(value)}</code><button type="button" data-copy="${escape(value)}">Copy</button></div>`;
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
<meta name="twitter:image" content="${escape(image)}"><style>${style}</style></head>
<body><main>${brand ? '<div class="brand"><a href="/">ONLY FOUR JOBS</a><span>AGENT MODE</span></div>' : ""}${body}</main>${script}</body></html>`;
}

function setup() {
  // One command: the server only lives for this run, and its tools are pre-approved.
  const oneCommand =
    "claude --mcp-config '" +
    JSON.stringify({ mcpServers: { onlyfourjobs: { type: "http", url: mcpUrl } } }) +
    "' --allowedTools mcp__onlyfourjobs " +
    JSON.stringify(ask);
  return page({
    title: "Only Four Jobs: let your agent take it",
    description: "Skip the quiz. Your agent has seen how you work. Let it answer for you.",
    image: site + "/og.png",
    url: site + "/agent",
    body: `<h1>Skip the quiz. Your agent takes it.</h1>
<p>It's seen your 2am prompts. Paste one prompt into ChatGPT, Claude, Gemini or any agent. It answers launch week as you and hands back a link to your card.</p>
<button type="button" class="action" data-copy="${escape(paste)}" data-done="Copied. Now paste it into your agent.">Copy the prompt</button>
<p class="hint"><small>Check the one-liner, then open the link to see your card.</small></p>
<p class="notice"><strong>Before you share</strong> · ${escape(agent.shareNotice)}</p>
<h2>Use Claude Code? One command.</h2>
${copyBox(oneCommand)}
<p><small>This approves the quiz tools for one run. In a repo, Claude can read your git history.</small></p>
<details><summary>Add it as an MCP server instead</summary>
<h2>Claude Code</h2>${copyBox("claude mcp add --transport http onlyfourjobs " + mcpUrl)}
<h2>Claude, ChatGPT, Cursor or anything else</h2><p class="gray">Add a custom connector or MCP server with this URL.</p>${copyBox(mcpUrl)}
<h2>Then ask it</h2>${copyBox(ask)}
</details>
<p class="notice"><small>No sign-in. We log the job and agent type for usage counts.</small></p>
<a class="action" href="/">Or take it yourself →</a>`,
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
<p>Paste this back to it and ask for a fixed link:</p>
<ul class="errors">${errors.map((e) => "<li>" + escape(e) + "</li>").join("")}</ul>
<a class="action" href="/agent">Start over</a>`,
  });
}

function share(r, code) {
  const url = site + "/a/" + code;
  const verdict = r.id === "smooth" ? "Smooth" : r.title;
  return page({
    title: "My agent says I'm " + (r.id === "adult" ? "an " : r.id === "smooth" ? "" : "a ") + verdict,
    description: r.agentName + " took Only Four Jobs for me. " + (r.tell || r.mix),
    image: url + "/og.png",
    url,
    // The card carries the masthead, so the page doesn't repeat it.
    brand: false,
    body: `<img src="/a/${code}/card.png" width="1080" height="1350" alt="${escape(
      "Answered by " + r.agentName + ". " + verdict + ". " + r.subtype + ". " + r.mix + " " +
        (r.tell ? "What gave me away. " + r.tell : r.receipts.join(". ") + ". Blind spot: " + r.blind),
    )}">
<a class="action" href="/">Take it yourself →</a>
<a class="action light" href="/agent">Have your agent take it</a>`,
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
  const forever = "public, max-age=3600, s-maxage=31536000";
  if (!code) return send(200, "text/html; charset=utf-8", setup(), "public, max-age=300, s-maxage=86400");
  // A link from the pasted prompt: /a/new?monday=b&... Agents sometimes rename
  // "new", so any answers in the query count. Score it, then send it to its code.
  if (!format && (code === "new" || searchParams.has("monday"))) {
    res.setHeader("X-Robots-Tag", "noindex");
    res.setHeader("Referrer-Policy", "no-referrer");
    let answers = agent.fromQuery(searchParams);
    // A tell that fails the card's filters costs the line, not the card. It's
    // dropped, never published, and the answers still have to be valid.
    if (answers.tell !== undefined && agent.check(answers).some((e) => e.startsWith("For tell"))) {
      const { tell, ...rest } = answers;
      answers = rest;
    }
    const errors = agent.check(answers);
    if (errors.length) return send(400, "text/html; charset=utf-8", mistake(errors), "no-store");
    const r = agent.report(answers);
    if (req.method === "GET") console.log("agent_result", r.id, answers.agent, "paste");
    res.setHeader("Location", "/a/" + r.code);
    return send(302, "text/plain; charset=utf-8", "", "no-store");
  }
  const input = agent.decode(code);
  if (!input) return send(404, "text/plain; charset=utf-8", "No such result.", "public, max-age=300");
  const r = agent.report(input);
  if (r.tell) {
    res.setHeader("X-Robots-Tag", "noindex");
    res.setHeader("Referrer-Policy", "no-referrer");
  }
  if (format === "card" || format === "og") return send(200, "image/png", card.png(r, format), forever);
  return send(200, "text/html; charset=utf-8", share(r, code), forever);
};
