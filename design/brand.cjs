// Icons and the link preview. They use the quiz's four colors, never the portraits.
const { Resvg } = require("@resvg/resvg-js");
const opentype = require("opentype.js");
const fs = require("node:fs");
const path = require("node:path");
const jobs = require("./archetypes.json");

const font = (name, weight) =>
  opentype.loadSync(
    path.join(
      __dirname,
      "../node_modules/@fontsource",
      name,
      "files",
      name + "-latin-" + weight + "-normal.woff",
    ),
  );
const anton = font("anton", 400);
const inter = font("inter", 800);
const ink = "#131311";
const paper = "#f8f7ef";
const colors = ["hot-person", "slop-cannon", "sre", "adult"].map((id) => [
  jobs[id].color,
  jobs[id].ink,
]);

// Outlined type renders the same on every device and in every unfurler.
function words(str, face, x, y, size, fill) {
  const d = face.getPath(str, x, y, size, { kerning: true }).toPathData(2);
  return `<path d="${d}" fill="${fill}"/>`;
}
const rect = (x, y, w, h, fill) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

// Four stripes, one per job, like the bands at the top of the quiz.
function stripes(size, radius = 0) {
  const band = size / 4;
  const cells = colors
    .map(([fill], i) => rect(0, i * band, size, band, fill))
    .join("");
  const clip = radius
    ? `<clipPath id="r"><rect width="${size}" height="${size}" rx="${radius}"/></clipPath>`
    : "";
  return svg(
    size,
    size,
    clip + (radius ? `<g clip-path="url(#r)">${cells}</g>` : cells),
  );
}

// 1200 × 630: the quiz's color bands on the left, the hook on the right.
function preview() {
  const W = 1200,
    H = 630,
    split = 690,
    band = H / 4;
  const bands = ["ONLY", "FOUR", "JOBS", "?"]
    .map((word, i) => {
      const [fill, text] = colors[i];
      return (
        rect(0, i * band, split, band, fill) +
        words(word, anton, 52, i * band + band * 0.79, 128, text)
      );
    })
    .join("");
  const right = [
    rect(split, 0, W - split, H, ink),
    words("WHICH ONE", anton, split + 52, 150, 92, paper),
    words("ARE YOU?", anton, split + 52, 250, 92, paper),
    words("A two-minute startup", inter, split + 52, 340, 31, paper),
    words("personality test.", inter, split + 52, 380, 31, paper),
    words("Survive launch week.", inter, split + 52, 440, 31, "#a8a69f"),
    words("Find your job.", inter, split + 52, 480, 31, "#a8a69f"),
    rect(split + 52, 516, W - split - 104, 3, "#4a4945"),
    words("onlyfourjobs.com", inter, split + 52, 562, 28, paper),
    words("by @yrechtman", inter, split + 52, 600, 24, "#a8a69f"),
  ].join("");
  return svg(W, H, bands + right);
}

const png = (markup) => new Resvg(markup).render().asPng();

// Fixed names at the site root: unfurlers and browsers look for these.
function buildBrand(dir) {
  fs.writeFileSync(path.join(dir, "favicon.svg"), stripes(64, 12));
  fs.writeFileSync(path.join(dir, "favicon-32.png"), png(stripes(32, 6)));
  fs.writeFileSync(path.join(dir, "apple-touch-icon.png"), png(stripes(180)));
  fs.writeFileSync(path.join(dir, "og.png"), png(preview()));
}
module.exports = buildBrand;
