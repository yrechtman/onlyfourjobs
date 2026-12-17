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

// Size each line by its visible ink so FOUR JOBS stays together at message size.
function headline(str, x, y, width, height) {
  const outline = anton.getPath(str, 0, 0, 150, { kerning: true });
  const box = outline.getBoundingBox();
  const sx = width / (box.x2 - box.x1);
  const sy = height / (box.y2 - box.y1);
  const transform = `translate(${x - box.x1 * sx} ${y - box.y1 * sy}) scale(${sx} ${sy})`;
  return `<path d="${outline.toPathData(2)}" transform="${transform}" fill="${paper}"/>`;
}

// Keep the same headline and plot centered on both social canvases.
function preview(W, H, scale) {
  const cx = 955,
    cy = 315,
    rx = 185,
    ry = 211;
  const at = ([, dx, dy], k) => [cx + dx * rx * k, cy + dy * ry * k];
  let plot = "";
  for (let j = 1; j <= 4; j++)
    plot += poly(
      axes.map((a) => at(a, j / 4)),
      `fill="none" stroke="${paper}" stroke-opacity="${j === 4 ? 0.42 : 0.17}" stroke-width="${j === 4 ? 3 : 2}"`,
    );
  plot += `<path d="M${cx - rx} ${cy}H${cx + rx}M${cx} ${cy - ry}V${cy + ry}" stroke="${paper}" stroke-opacity="0.26" stroke-width="2"/>`;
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
      `fill="${axes[i][3]}" fill-opacity="0.44" stroke="${axes[i][3]}" stroke-width="6" stroke-linejoin="round"`,
    );
  });
  axes.forEach((axis, i) => {
    const [x, y] = at(axis, shapes[i][i]);
    plot += `<circle cx="${x}" cy="${y}" r="9" fill="${axis[3]}"/>`;
  });
  // Messages crops the sides. Scale the entire composition about its center
  // so both the first letter and the last point fit even in a 4:3 frame.
  const left = (W - 1200 * scale) / 2;
  const top = (H - 630 * scale) / 2;
  return svg(
    W,
    H,
    `<rect width="${W}" height="${H}" fill="${night}"/>` +
      `<g transform="translate(${left} ${top}) scale(${scale})">` +
      headline("THERE ARE ONLY", 61, 151, 424, 62) +
      headline("FOUR JOBS.", 56, 237, 658, 181) +
      plot +
      "</g>",
  );
}

// Keep the old square URL working without advertising a second image to Messages.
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
  const wide = png(preview(1200, 630, 0.72));
  // Match the 14:9 image frame observed in X Chat on iPhone.
  const chat = png(preview(1120, 720, 0.8));
  fs.writeFileSync(path.join(dir, "favicon.svg"), icon(64, 14));
  fs.writeFileSync(path.join(dir, "favicon-32.png"), small);
  fs.writeFileSync(path.join(dir, "favicon.ico"), ico(small));
  fs.writeFileSync(path.join(dir, "apple-touch-icon.png"), png(icon(180)));
  fs.writeFileSync(path.join(dir, "og.png"), wide);
  fs.writeFileSync(path.join(dir, "og-square.png"), png(squarePreview()));
  return { wide, chat };
}
module.exports = buildBrand;
