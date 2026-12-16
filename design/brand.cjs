// Homepage link preview and four-pointed star icons.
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
const night = "#141412";
const paper = "#f8f7ef";
// Same axis positions as card three: Slop Cannon up, SRE right, Adult down, Hot Person left.
const axes = [
  ["slop-cannon", 0, -1, "#b3fa18"],
  ["sre", 1, 0, "#6995ff"],
  ["adult", 0, 1, jobs.adult.color],
  ["hot-person", -1, 0, "#ff625b"],
];

// Outlined type renders the same on every device and in every unfurler.
function words(str, face, x, y, size) {
  const left = x - face.getAdvanceWidth(str, size, { kerning: true }) / 2;
  const d = face.getPath(str, left, y, size, { kerning: true }).toPathData(2);
  return `<path d="${d}" fill="${paper}"/>`;
}
const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const pts = (list) =>
  list.map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join(" ");
const poly = (list, attrs) => `<polygon points="${pts(list)}" ${attrs}/>`;

// A four-pointed star: one colored point per job, meeting at the center.
function star(cx, cy, r, waist) {
  return axes
    .map(([, dx, dy, color], i) => {
      const [, px, py] = axes[(i + 3) % 4];
      const [, nx, ny] = axes[(i + 1) % 4];
      const side = (ax, ay) => [
        cx + ((dx + ax) * waist) / 2,
        cy + ((dy + ay) * waist) / 2,
      ];
      return poly(
        [[cx, cy], side(px, py), [cx + dx * r, cy + dy * r], side(nx, ny)],
        `fill="${color}"`,
      );
    })
    .join("");
}
function icon(size, radius) {
  const bg = radius
    ? `<rect width="${size}" height="${size}" rx="${radius}" fill="${night}"/>`
    : `<rect width="${size}" height="${size}" fill="${night}"/>`;
  return svg(
    size,
    size,
    bg + star(size / 2, size / 2, size * 0.42, size * 0.2),
  );
}

// Keep the headline and question in the center 630 × 630 for square crops.
// Each poster has two faces. Choose the crop that faces inward.
function preview() {
  function portrait(id, x, y, align, width = 285) {
    const file = path.join(__dirname, "art", jobs[id].art + ".png");
    const data = fs.readFileSync(file, "base64");
    return `<image x="${x}" y="${y}" width="${width}" height="315" preserveAspectRatio="${align}YMid slice" xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="data:image/png;base64,${data}"/>`;
  }
  return svg(
    1200,
    630,
    `<rect width="1200" height="630" fill="${night}"/>` +
      portrait("hot-person", -23, 0, "xMin", 308) +
      portrait("adult", 0, 315, "xMin") +
      portrait("slop-cannon", 915, 0, "xMax") +
      portrait("sre", 915, 315, "xMin") +
      words("ONLY FOUR", anton, 600, 183, 134) +
      words("JOBS", anton, 600, 449, 274) +
      words("Which one are you?", inter, 600, 556, 51),
  );
}

// Keep the old square URL working without advertising a second image to Messages.
function squarePreview() {
  return svg(
    600,
    600,
    `<rect width="600" height="600" fill="${night}"/>` +
      star(300, 223, 172, 82) +
      words("ONLY FOUR JOBS", anton, 300, 532, 86),
  );
}

const png = (markup) => new Resvg(markup).render().asPng();

// Some clients fetch /favicon.ico directly, ignoring the HTML icon links.
// One 32-bit PNG entry in an ICO directory.
function ico(image) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2); // icon
  header.writeUInt16LE(1, 4); // one image
  header[6] = header[7] = 32;
  header.writeUInt16LE(1, 10); // planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(image.length, 14);
  header.writeUInt32LE(header.length, 18);
  return Buffer.concat([header, image]);
}

// Fixed names at the site root: unfurlers and browsers look for these.
function buildBrand(dir) {
  const small = png(icon(32, 7));
  const wide = png(preview());
  fs.writeFileSync(path.join(dir, "favicon.svg"), icon(64, 14));
  fs.writeFileSync(path.join(dir, "favicon-32.png"), small);
  fs.writeFileSync(path.join(dir, "favicon.ico"), ico(small));
  fs.writeFileSync(path.join(dir, "apple-touch-icon.png"), png(icon(180)));
  fs.writeFileSync(path.join(dir, "og.png"), wide);
  fs.writeFileSync(path.join(dir, "og-square.png"), png(squarePreview()));
  return wide;
}
module.exports = buildBrand;
