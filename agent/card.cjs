// Draws agent-mode cards on the server with the quiz's own fonts and renderer.
const path = require("node:path");
const fs = require("node:fs");
const { createCanvas, GlobalFonts, Image } = require("@napi-rs/canvas");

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

// Only read the requested PNG, never an entire deck or a remote URL.
// Filenames come from the private build manifest, never from query data.
const artwork = require("../dist/agent-art.json");
function imageFor(report, format) {
  const entry = format === "match" ? artwork.matches[report.comp.name]
    : format === "card" || format === "og" ? artwork.covers[report.title] : null;
  if (!entry) return null;
  const image = new Image();
  image.src = fs.readFileSync(path.join(__dirname, "../dist/web", entry.url));
  return image;
}

// Keep existing unversioned URLs working. New deck and chat links bypass
// cached versions of the old text-only covers, match cards and previews.
function imagePath(format) {
  const changed = format === "card" || format === "match" || format === "og";
  return format + ".png" + (changed ? "?art=2" : "");
}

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
    : artwork.covers[title].caption;
  const alt = {
    card: title + ". " + agentSubtitle(r) + ". " + cover,
    read: title + ". " + (r.evidence?.pick.headline || r.core) + " " +
      (r.evidence?.lines || r.receipts).join(" ") + " " + r.pairing,
    split: r.subtype + ". " + points + ". " + r.mix,
    match: artwork.matches[r.comp.name].alt,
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
  renderAgentCard(canvas, report, format, imageFor(report, format));
  return canvas.encodeSync("png");
}
module.exports = { png, sizes, deck, imagePath };
