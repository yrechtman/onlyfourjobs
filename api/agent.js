// Agent mode pages: /agent explains the setup, /a/<code> shares a result,
// /a/<code>/card.png and /a/<code>/og.png are its images. The code holds every
// answer, so each one is rebuilt here with the quiz's own scoring.
const agent = require("../agent/quiz.cjs");
const card = require("../agent/card.cjs");

const site = "https://onlyfourjobs.com";
const mcpUrl = site + "/mcp";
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
img{display:block;width:100%;height:auto;margin-top:18px}main>img:first-child{margin-top:0}`;

function copyBox(value) {
  return `<div class="copy"><code>${escape(value)}</code><button type="button" data-copy="${escape(value)}">Copy</button></div>`;
}
const script = `<script>document.addEventListener("click",function(e){var b=e.target.closest("[data-copy]");if(!b)return;navigator.clipboard.writeText(b.dataset.copy).then(function(){b.textContent="Copied";setTimeout(function(){b.textContent="Copy"},1500)})})</script>`;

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
  return page({
    title: "Only Four Jobs: let your agent take it",
    description: "Skip the quiz. Your agent has seen how you work. Let it answer for you.",
    image: site + "/og.png",
    url: site + "/agent",
    body: `<h1>Skip the quiz. Your agent takes it.</h1>
<p>It’s seen your 2am prompts. It plays launch week as you, then puts what gave you away right on the card.</p>
<h2>1. Add the server</h2>
<p class="gray">Claude Code</p>${copyBox("claude mcp add --transport http onlyfourjobs " + mcpUrl)}
<p class="gray">Claude, ChatGPT, Cursor or anything else: add a custom connector or MCP server with this URL</p>${copyBox(mcpUrl)}
<h2>2. Ask it</h2>
<p><strong>Before you share</strong> · ${escape(agent.shareNotice)}</p>
${copyBox(ask)}
<p><small>No sign-in. We log the job and agent type for usage counts.</small></p>
<a class="action" href="/">Or take it yourself →</a>`,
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
