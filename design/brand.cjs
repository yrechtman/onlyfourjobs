// Icons and the link preview, drawn as star plots like result card three.
// They use the quiz's four colors, never the portraits.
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
const gray = "#a8a69f";
// Same axis positions as card three: Slop Cannon up, SRE right, Adult down, Hot Person left.
const axes = [
  ["slop-cannon", 0, -1, "#b3fa18"],
  ["sre", 1, 0, "#6995ff"],
  ["adult", 0, 1, jobs.adult.color],
  ["hot-person", -1, 0, "#ff625b"],
];

// Outlined type renders the same on every device and in every unfurler.
function words(str, face, x, y, size, fill, align = "left") {
  const width = face.getAdvanceWidth(str, size, { kerning: true });
  const left =
    align === "center" ? x - width / 2 : align === "right" ? x - width : x;
  const d = face.getPath(str, left, y, size, { kerning: true }).toPathData(2);
  return `<path d="${d}" fill="${fill}"/>`;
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

// 1200 × 630: a star plot on the left, the premise on the right.
function preview() {
  const W = 1200,
    H = 630,
    cx = 360,
    cy = 330,
    r = 185;
  const at = ([, dx, dy], k) => [cx + dx * r * k, cy + dy * r * k];
  let plot = "";
  for (let j = 1; j <= 4; j++)
    plot += poly(
      axes.map((a) => at(a, j / 4)),
      `fill="none" stroke="${j === 4 ? "#787875" : "#3a3a37"}" stroke-width="${j === 4 ? 3 : 2}"`,
    );
  plot += `<path d="M${cx - r} ${cy}H${cx + r}M${cx} ${cy - r}V${cy + r}" stroke="#5a5955" stroke-width="2"/>`;
  // Four players, each spiking toward a different job.
  const shapes = [
    [0.95, 0.35, 0.2, 0.45],
    [0.3, 0.9, 0.5, 0.25],
    [0.25, 0.45, 0.95, 0.4],
    [0.55, 0.2, 0.35, 0.9],
  ];
  shapes.forEach((ks, i) => {
    plot += poly(
      axes.map((a, j) => at(a, ks[j])),
      `fill="${axes[i][3]}" fill-opacity="0.28" stroke="${axes[i][3]}" stroke-width="3" stroke-linejoin="round"`,
    );
  });
  const labels = [
    ["SLOP CANNON", cx, cy - r - 22],
    ["SRE", cx + r + 14, cy + 12, "left"],
    ["ADULT", cx, cy + r + 50],
    ["HOT PERSON", cx - r - 14, cy + 12, "right"],
  ];
  labels.forEach(([text, x, y, align = "center"], i) => {
    plot += words(text, anton, x, y, 34, axes[i][3], align);
  });
  const right = [
    words("THERE ARE", anton, 640, 170, 88, paper),
    words("ONLY FOUR", anton, 640, 268, 88, paper),
    words("JOBS.", anton, 640, 366, 88, paper),
    words("Which one are you?", inter, 640, 432, 32, paper),
    words("A two-minute startup personality test.", inter, 640, 474, 24, gray),
    `<rect x="640" y="510" width="508" height="3" fill="#3a3a37"/>`,
    words("onlyfourjobs.com", inter, 640, 556, 28, paper),
    words("by @yrechtman", inter, 640, 594, 24, gray),
  ].join("");
  return svg(
    W,
    H,
    `<rect width="${W}" height="${H}" fill="${night}"/>` + plot + right,
  );
}

// Compact link previews can use this without cropping the wide headline.
function squarePreview() {
  return svg(
    600,
    600,
    `<rect width="600" height="600" fill="${night}"/>` +
      star(300, 223, 172, 82) +
      words("ONLY FOUR JOBS", anton, 300, 532, 86, paper, "center"),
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
