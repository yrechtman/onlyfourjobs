// Card four: your pop-culture match. Photos print in black and white inside a
// frame in the character's job color, so every card reads as one set.
// Characters without a photo get their signature object instead. Rendered once
// per character.
const { Resvg } = require("@resvg/resvg-js");
const { Image } = require("@napi-rs/canvas");
const opentype = require("opentype.js");
const fs = require("node:fs");
const path = require("node:path");
const game = require("../prototype/game.js");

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
const heavy = font("inter", 800);
const ink = "#131311";
const paper = "#f8f7ef";
const gray = "#77756f";
const red = "#f44930";

function words(str, face, x, y, size, fill, align = "left", max = 984) {
  let width = face.getAdvanceWidth(str, size, { kerning: true });
  // Shrink to fit rather than overflow the card.
  if (width > max) {
    size = (size * max) / width;
    width = max;
  }
  const left =
    align === "center" ? x - width / 2 : align === "right" ? x - width : x;
  const d = face.getPath(str, left, y, size, { kerning: true }).toPathData(2);
  return `<path d="${d}" fill="${fill}"/>`;
}
// Break into lines that fit, shrinking until it takes at most `most` lines.
function wrap(str, face, size, max, most, least = size * 0.7) {
  const width = (t) => face.getAdvanceWidth(t, size, { kerning: true });
  for (; ; size -= 2) {
    const lines = [""];
    for (const word of str.split(" ")) {
      const next = lines.at(-1) ? lines.at(-1) + " " + word : word;
      if (lines.at(-1) && width(next) > max) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    if (lines.length <= most || size - 2 < least) return { lines, size };
  }
}
// A wrapped paragraph whose first baseline is y. Returns the svg and the last baseline.
function para(str, face, x, y, size, fill, max, most, lead = 1.2) {
  const fit = wrap(str, face, size, max, most);
  const step = fit.size * lead;
  const svg = fit.lines
    .map((l, i) => words(l, face, x, y + i * step, fit.size, fill, "left", max))
    .join("");
  return { svg, end: y + (fit.lines.length - 1) * step };
}
const rect = (x, y, w, h, fill, extra = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const circle = (x, y, r, fill, extra = "") =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const line = (d, stroke, w) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shape = (d, fill) => `<path d="${d}" fill="${fill}"/>`;

// Signature objects for characters without a photo, drawn in a 600 × 600 box at (0, 0).
const objects = {
  "Peter Sullivan": () =>
    line("M-260 -230 V200 H270", ink, 16) +
    line("M-240 150 L-150 90 L-70 110 L20 10 L100 -40 L160 -150", ink, 18) +
    line("M160 -150 L190 180", red, 20) +
    shape("M190 210 L160 160 L222 158 Z", red) +
    circle(160, -150, 18, red),
  "Danny Ocean": () =>
    `<g transform="rotate(-14)">` +
    rect(
      -250,
      -220,
      230,
      320,
      paper,
      'rx="20" stroke="#131311" stroke-width="12"',
    ) +
    words("A", anton, -220, -130, 90, ink) +
    `</g><g transform="rotate(10)">` +
    rect(
      -60,
      -250,
      230,
      320,
      paper,
      'rx="20" stroke="#131311" stroke-width="12"',
    ) +
    words("K", anton, -30, -160, 90, red) +
    `</g>` +
    circle(140, 150, 120, red) +
    circle(
      140,
      150,
      120,
      "none",
      'stroke="#f8f7ef" stroke-width="22" stroke-dasharray="40 34"',
    ) +
    circle(140, 150, 70, ink),
  "Basher Tarr": () =>
    circle(-40, 60, 170, ink) +
    rect(-80, -150, 80, 70, ink, 'rx="10"') +
    line("M-40 -150 Q-10 -230 80 -220 Q170 -210 190 -270", ink, 14) +
    circle(196, -282, 34, "#ffcf3f") +
    circle(196, -282, 16, red) +
    circle(-100, 0, 36, "#4a4a46"),
  "Rusty Ryan": () =>
    // Always eating: a shrimp cocktail.
    shape("M-200 -120 L200 -120 L0 90 Z", paper) +
    line("M-200 -120 L200 -120 L0 90 Z", ink, 14) +
    line("M0 90 V230", ink, 24) +
    rect(-110, 222, 220, 26, ink, 'rx="13"') +
    [-120, -40, 40, 120]
      .map((x) =>
        line(`M${x} -120 q-30 -110 40 -150 q60 -20 50 40`, "#ff8a65", 34),
      )
      .join(""),
  "John Tuld": () =>
    // Sell it all.
    rect(-260, -170, 520, 260, red, 'rx="16"') +
    line("M-260 -170 H260 V90 H-260 Z", ink, 14) +
    words("SELL", anton, -175, 30, 200, paper) +
    line("M-150 90 V240 M150 90 V240", ink, 22),
  "Andy Greenwald": () =>
    // A TV, mid-season.
    rect(-240, -170, 480, 320, ink, 'rx="30"') +
    rect(-205, -140, 330, 260, "#9ad0ff", 'rx="18"') +
    circle(175, -80, 22, paper) +
    circle(175, 0, 22, paper) +
    line("M-60 -170 L-140 -280 M20 -170 L100 -280", ink, 14) +
    line("M-160 150 L-190 220 M160 150 L190 220", ink, 18),
  "Sam Rogers": () =>
    // A dog bowl. He'd stay for the dog.
    shape("M-240 40 L240 40 L190 190 L-190 190 Z", ink) +
    rect(-260, 20, 520, 40, ink, 'rx="20"') +
    words("DOG", anton, -70, 160, 110, paper) +
    circle(-80, -90, 46, "#c9925a") +
    circle(20, -120, 46, "#c9925a") +
    circle(110, -80, 46, "#c9925a"),
};

const slug = (name) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const art = path.join(__dirname, "art/comps");
// Where each face is: [x, y, face height], as fractions of the photo.
const focus = JSON.parse(fs.readFileSync(path.join(art, "focus.json"), "utf8"));
function photo(comp) {
  const key = slug(comp.name);
  const file = path.join(art, key + ".jpg");
  if (!fs.existsSync(file)) return null;
  const data = fs.readFileSync(file);
  const img = new Image();
  img.src = data;
  return {
    href: "data:image/jpeg;base64," + data.toString("base64"),
    w: img.width,
    h: img.height,
    face: focus[key] || [0.5, 0.3, 0.3],
  };
}
// Scale so the face fills about the same share of every frame, then put it
// a bit above the middle. Never leave a gap: the photo always covers the frame.
function frameFace(pic, w, h, share, at = 0.4) {
  const [fx, fy, fh] = pic.face;
  const cover = Math.max(w / pic.w, h / pic.h);
  const scale = Math.max(cover, (h * share) / (fh * pic.h));
  const iw = pic.w * scale,
    ih = pic.h * scale;
  const clamp = (v, lo) => Math.min(0, Math.max(lo, v));
  return {
    x: clamp(w / 2 - fx * iw, w - iw),
    y: clamp(h * at - fy * ih, h - ih),
    iw,
    ih,
  };
}
// A character's color is the job they lead with. Smooth is gray.
const lead = (comp) =>
  comp.type === "smooth"
    ? "#b9b7ae"
    : game.roles[comp.type.split("/")[0]].color;
// Plain black and white with a little extra contrast.
const mono = (id) =>
  `<filter id="${id}" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.08" intercept="-0.03"/><feFuncG type="linear" slope="1.08" intercept="-0.03"/><feFuncB type="linear" slope="1.08" intercept="-0.03"/></feComponentTransfer></filter>`;
// The photo sits inside a frame in the character's job color.
function picture(comp, x, y, w, h, id, border, share) {
  const color = lead(comp);
  const pic = photo(comp);
  const frame = rect(
    x - border,
    y - border,
    w + 2 * border,
    h + 2 * border,
    color,
  );
  const clip = `<clipPath id="c${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>`;
  if (pic) {
    const f = frameFace(pic, w, h, share);
    return (
      frame +
      clip +
      mono("m" + id) +
      `<g clip-path="url(#c${id})"><image href="${pic.href}" x="${(x + f.x).toFixed(1)}" y="${(y + f.y).toFixed(1)}" width="${f.iw.toFixed(1)}" height="${f.ih.toFixed(1)}" preserveAspectRatio="none" filter="url(#m${id})"/></g>`
    );
  }
  const draw = objects[comp.name];
  const k = Math.min(w, h) / 650;
  return (
    frame +
    clip +
    rect(x, y, w, h, paper) +
    (draw
      ? `<g clip-path="url(#c${id})"><g transform="translate(${x + w / 2} ${y + h / 2}) scale(${k})">${draw()}</g></g>`
      : words(
          comp.name[0],
          anton,
          x + w / 2,
          y + h * 0.75,
          h * 0.7,
          ink,
          "center",
        ))
  );
}

// A character's own shape, in the same axis layout as card three.
function miniPlot(comp, cx, cy, r, pad = 18) {
  const axes = [
    ["slop", 0, -1],
    ["sre", 1, 0],
    ["adult", 0, 1],
    ["hot", -1, 0],
  ];
  const top = Math.max(...Object.values(comp.shape));
  const at = ([, dx, dy], k) =>
    (cx + dx * r * k).toFixed(1) + "," + (cy + dy * r * k).toFixed(1);
  return (
    rect(
      cx - r - pad,
      cy - r - pad,
      2 * (r + pad),
      2 * (r + pad),
      paper,
      `rx="${pad * 0.7}"`,
    ) +
    `<polygon points="${axes.map((a) => at(a, 1)).join(" ")}" fill="none" stroke="${ink}" stroke-opacity="0.35" stroke-width="${Math.max(1.5, r / 16)}"/>` +
    `<polygon points="${axes.map((a) => at(a, comp.shape[a[0]] / top)).join(" ")}" fill="${lead(comp)}" stroke="${ink}" stroke-width="${Math.max(1.5, r / 16)}"/>`
  );
}

// Name each corner of the hero plot, in the same colors as card three.
function axisLabels(cx, cy, r, size = 20) {
  const c = (key) =>
    key === "sre"
      ? "#3d6bea"
      : key === "hot"
        ? "#e8413a"
        : key === "slop"
          ? "#5f8f00"
          : "#c98a00";
  const t = (key, x, y, align) =>
    words(
      game.roles[key].title.toUpperCase(),
      heavy,
      x,
      y,
      size,
      c(key),
      align,
      220,
    );
  return (
    t("slop", cx, cy - r - size * 0.5, "center") +
    t("adult", cx, cy + r + size * 1.25, "center") +
    t("hot", cx - r - size * 0.6, cy + size * 0.35, "right") +
    t("sre", cx + r + size * 0.6, cy + size * 0.35, "left")
  );
}
// Card four: your closest match, then the three closest others in your type.
// Everyone else in the type is listed under "Why this result?".
const peers = (comp) => game.cluster(comp).slice(0, 3);
function matchCard(comp) {
  const type = game.typeName(comp.type).toUpperCase();
  const others = peers(comp);
  // Portrait on the left, who they are on the right.
  const name = para(
    comp.name.toUpperCase(),
    anton,
    536,
    300,
    92,
    ink,
    496,
    2,
    1.02,
  );
  const from = words(
    comp.from,
    heavy,
    536,
    name.end + 52,
    32,
    gray,
    "left",
    496,
  );
  // A two-line name leaves less room, so the tagline sets a little tighter.
  const long = name.end > 300;
  const why = long
    ? para(comp.why, heavy, 536, name.end + 102, 30, ink, 480, 3, 1.2)
    : para(comp.why, heavy, 536, name.end + 106, 32, ink, 480, 3, 1.25);
  // The plot sits in the same place on every card, under the words.
  const plot = 714;
  let s =
    rect(0, 0, 1080, 1350, paper) +
    words("ONLY FOUR JOBS", heavy, 48, 80, 43, ink) +
    words("04 / 05", heavy, 1032, 80, 41, ink, "right") +
    rect(48, 108, 984, 6, ink) +
    words("YOUR MATCH  ·  " + type, heavy, 48, 184, 38, ink) +
    picture(comp, 60, 226, 432, 540, "hero", 12, 0.34) +
    name.svg +
    from +
    why.svg +
    miniPlot(comp, 784, plot, 56, 12) +
    axisLabels(784, plot, 56 + 12, 26) +
    rect(48, 828, 984, 3, ink);
  if (others.length)
    s += words(
      comp.type === "smooth" ? "ALSO SMOOTH" : "ALSO " + type,
      heavy,
      48,
      880,
      30,
      gray,
    );
  // Three big tiles, centered if there are fewer.
  const w = 304,
    gap = 36;
  const left = 48 + (984 - others.length * w - (others.length - 1) * gap) / 2;
  others.forEach((o, i) => {
    const x = left + i * (w + gap),
      y = 912;
    const label = para(o.name, heavy, x, y + 238, 32, ink, w - 76, 2, 1.08);
    s +=
      picture(o, x + 5, y + 5, w - 10, 190, "t" + i, 5, 0.5) +
      label.svg +
      words(o.from, heavy, x, label.end + 34, 24, gray, "left", w - 76) +
      miniPlot(o, x + w - 30, y + 236, 22, 8);
  });
  s +=
    rect(48, 1259, 984, 6, ink) +
    words("onlyfourjobs.com  ·  @yrechtman", heavy, 48, 1320, 39, ink) +
    words("THE MATCH", heavy, 1032, 1320, 37, ink, "right");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">${s}</svg>`;
}

function buildMatches() {
  return game.comps.map((comp) => ({
    name: comp.name,
    slug: slug(comp.name),
    png: new Resvg(matchCard(comp)).render().asPng(),
    alt:
      "Your match: " +
      comp.name +
      ", " +
      comp.from +
      ". " +
      comp.why +
      " Also " +
      game.typeName(comp.type) +
      ": " +
      peers(comp)
        .map((o) => o.name)
        .join(", ") +
      ".",
  }));
}
module.exports = { buildMatches, matchCard, peers, slug };
