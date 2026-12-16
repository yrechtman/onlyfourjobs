// Draws agent-mode cards on the server with the quiz's own fonts and renderer.
const path = require("node:path");
const { createCanvas, GlobalFonts } = require("@napi-rs/canvas");

globalThis.game = require("../prototype/game.js");
const { renderAgentCard } = require("../prototype/results.js");

const fonts = path.join(__dirname, "../node_modules/@fontsource");
GlobalFonts.registerFromPath(
  path.join(fonts, "inter/files/inter-latin-800-normal.woff2"),
  "Inter",
);
GlobalFonts.registerFromPath(
  path.join(fonts, "anton/files/anton-latin-400-normal.woff2"),
  "Anton",
);

const sizes = { card: [1080, 1350], og: [1200, 630] };
function png(report, format = "card") {
  const canvas = createCanvas(...sizes[format]);
  renderAgentCard(canvas, report, format);
  return canvas.encodeSync("png");
}
module.exports = { png, sizes };
