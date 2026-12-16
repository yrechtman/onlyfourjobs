// Draws agent-mode cards on the server with the quiz's own fonts and renderer.
const path = require("node:path");
const { createCanvas, GlobalFonts } = require("@napi-rs/canvas");

globalThis.game = require("../prototype/game.js");
const { agentPages, cardNames, agentSubtitle, agentWords, cofounderAd, renderAgentCard } =
  require("../prototype/results.js");

const fonts = path.join(__dirname, "../node_modules/@fontsource");
GlobalFonts.registerFromPath(
  path.join(fonts, "inter/files/inter-latin-800-normal.woff2"),
  "Inter",
);
GlobalFonts.registerFromPath(
  path.join(fonts, "anton/files/anton-latin-400-normal.woff2"),
  "Anton",
);

const sizes = Object.fromEntries(Object.keys(agentPages).map((format) => [format, [1080, 1350]]));
sizes.og = [1200, 630];

// The share page and MCP can describe the whole deck without drawing six PNGs.
function deck(r) {
  const { roles } = globalThis.game;
  const title = roles[r.id].title;
  const { wanted, offer, ask } = cofounderAd(r);
  const target = wanted ? roles[wanted].title : "Anyone decisive";
  const points = ["slop", "sre", "adult", "hot"]
    .map((id) => roles[id].title + " " + r.points[id] + " points").join(", ");
  const cover = r.tell
    ? "What gave me away. " + r.tell
    : r.receipts.join(". ") + ". Blind spot: " + r.blind;
  const alt = {
    card: title + ". " + agentSubtitle(r) + ". " + r.mix + " " + cover,
    read: title + ". " + (r.evidence?.pick.headline || r.core) + " " +
      (r.evidence?.lines || r.receipts).join(" ") + " " + r.pairing,
    split: r.subtype + ". " + points + ". " + r.mix,
    match: title + ". Your match: " + r.comp.name + ", " + r.comp.from + ". " + r.comp.why,
    blind: title + ". " + r.blind + (r.experiment ? " " + r.experiment : ""),
    cofounder: "Cofounder wanted. " + target + ". Me: " + title + ". " + offer + " You: " + ask + " DM me.",
  };
  return Object.entries(agentPages).map(([format, page]) => ({
    format, label: cardNames[page], alt: "Answered by " + r.agentName + ". " + agentWords(alt[format]),
  }));
}

function png(report, format = "card") {
  if (!Object.hasOwn(sizes, format)) throw new RangeError("Unknown card format");
  const canvas = createCanvas(...sizes[format]);
  renderAgentCard(canvas, report, format);
  return canvas.encodeSync("png");
}
module.exports = { png, sizes, deck };
