// Draws agent-mode cards on the server with the quiz's own fonts and renderer.
const path = require("node:path");
const fs = require("node:fs");
const { createCanvas, GlobalFonts, Image, Path2D } = require("@napi-rs/canvas");

const { agentMark } = require("./marks.cjs");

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

// New cover and preview URLs bypass cached art. Original URLs still resolve.
function imagePath(format) {
  const version = format === "card" || format === "og" ? 7 : format === "read" || format === "match" ? 4 : 3;
  return format + ".png?art=" + version;
}

const sizes = Object.fromEntries(Object.keys(agentPages).map((format) => [format, [1080, 1350]]));
sizes.og = [1200, 630];

function caption(report) {
  return report.evidence?.portrait?.join(" ") || artwork.covers[report.title].caption;
}

// The share page and MCP can describe the whole deck without drawing six PNGs.
function deck(r) {
  const { roles } = globalThis.game;
  const title = roles[r.id].title;
  const { wanted, offer, ask } = cofounderAd(r);
  const target = wanted ? roles[wanted].title : "Anyone decisive";
  const view = r.profileView;
  const points = ["slop", "sre", "adult", "hot"]
    .map((id) => roles[id].title + " " + r.points[id] + (r.combined ? " of 10" : " points")).join(", ");
  const cover = r.tell ? "“" + r.tell + "”" : caption(r);
  const alt = {
    card: title + ". " + cover + (view ? " " + view.stamp + "." : r.tell ? "" : " " + agentSubtitle(r) + "."),
    read: title + ". " + (r.evidence?.pick.headline || r.core) + " " +
      (r.evidence?.story || r.receipts.join(" ")) + " " + r.pairing,
    split: (view ? view.verdict + " " + view.stamp + ". " : "") + agentSubtitle(r) + ". " + points + ". " + r.mix,
    match: artwork.matches[r.comp.name].alt,
    blind: title + ". " + r.blind + (r.experiment ? " " + r.experiment : "") + (view?.dissent ? " " + view.dissent : ""),
    cofounder: "Cofounder wanted. " + target + ". Me: " + title + ". " + offer + " You: " + ask + " DM me.",
  };
  return Object.entries(agentPages).map(([format, page]) => ({
    format, label: cardNames[page], alt: "Answered by " + r.agentName + ". " + agentWords(alt[format]),
  }));
}

function png(report, format = "card") {
  if (!Object.hasOwn(sizes, format)) throw new RangeError("Unknown card format");
  const canvas = createCanvas(...sizes[format]);
  const mark = agentMark(report.agent);
  renderAgentCard(canvas, report, format, imageFor(report, format), mark && new Path2D(mark), caption(report));
  return canvas.encodeSync("png");
}
module.exports = { png, sizes, deck, imagePath, caption };
