const jobs = require("./archetypes.json");
const fs = require("node:fs");
const opentype = require("opentype.js");
const path = require("node:path");
const font = (name, weight = 400, style = "normal") =>
  opentype.loadSync(
    path.join(
      __dirname,
      "..",
      "node_modules",
      "@fontsource",
      name,
      "files",
      name + "-latin-" + weight + "-" + style + ".woff",
    ),
  );
const fonts = {
  serif: font("instrument-serif"),
  italic: font("instrument-serif", 400, "italic"),
  sans: font("inter"),
  medium: font("inter", 500),
  bold: font("inter", 600),
  heavy: font("inter", 800),
  mono: font("ibm-plex-mono"),
  poster: font("anton"),
};
const { sin, cos, PI } = Math;
const tau = PI * 2;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const f = (n) => Number(n.toFixed(2));
const rect = (x, y, w, h, c) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const circle = (x, y, r, c, stroke = "none", w = 1) =>
  `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}" stroke="${stroke}" stroke-width="${w}"/>`;
const p = (d, c = "none", s = "none", w = 1) =>
  `<path d="${d}" fill="${c}" stroke="${s}" stroke-width="${w}"/>`;
const line = (x, y, a, b, s, w = 1) => p(`M${x} ${y}L${a} ${b}`, "none", s, w);
const g = (transform, content) => `<g transform="${transform}">${content}</g>`;
const root = (bg, content) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">${rect(0, 0, 1080, 1350, bg)}${content}</svg>`;
// Outline the type so card rendering and downloads are identical on every device.
function t(
  str,
  face,
  x,
  y,
  size,
  fill,
  align = "left",
  tracking = 0,
  max = 970,
  stretch = false,
) {
  const ft = fonts[face],
    opts = { kerning: true, letterSpacing: tracking / size };
  const d = ft.getPath(str, 0, 0, size, opts),
    bb = d.getBoundingBox(),
    width = bb.x2 - bb.x1;
  const sx = stretch ? max / width : Math.min(1, max / width);
  const dx =
    x -
    (align === "center"
      ? (width * sx) / 2
      : align === "right"
        ? width * sx
        : 0);
  return g(
    `translate(${f(dx)} ${y}) scale(${sx} 1) translate(${f(-bb.x1)} 0)`,
    p(d.toPathData(2), fill),
  );
}
const lines = (
  arr,
  face,
  x,
  y,
  sz,
  leading,
  color,
  align = "left",
  tracking = 0,
  max = 970,
  stretch = false,
) =>
  arr
    .map((s, i) =>
      t(s, face, x, y + leading * i, sz, color, align, tracking, max, stretch),
    )
    .join("");
const ink = "#1b201d",
  paper = "#f8f3e7",
  scarlet = "#ba351c";
const domain = "onlyfourjobs.com";
const findings = ["Hot Person", "Slop Cannon", "SRE"];
const sources = ["Quiz", "Twitter / X", "GitHub"];
function star(x, y, r, c, n = 10, inner = 0.58) {
  return p(
    "M" +
      Array.from({ length: n * 2 }, (_, i) => {
        const a = (i * PI) / n;
        const b = i % 2 ? inner * r : r;
        return f(x + cos(a) * b) + " " + f(y + sin(a) * b);
      }).join("L") +
      "Z",
    c,
  );
}
function telephone() {
  const body =
    "M-227 38 Q-201 -65 -193 -107 Q-186 -137 -137 -138 L137 -138 Q186 -137 193 -107 L233 52 L291 126 Q299 138 299 171 Q299 192 263 194 L-263 194 Q-299 192 -299 171 Q-299 138 -291 126 Z";
  const hand =
    "M-315 -113 Q-325 -137 -299 -183 C-266 -242 -136 -253 0 -253 C136 -253 266 -242 299 -183 Q325 -137 315 -113 L213 -106 Q193 -166 142 -169 C52 -175 -52 -175 -142 -169 Q-193 -166 -213 -106Z";
  const cap =
    "M-331 -75 L-326 -108 Q-325 -127 -308 -131 L-223 -141 Q-205 -141 -200 -121 L-190 -94 Q-187 -80 -202 -77 L-315 -62 Q-330 -60 -331 -75Z";
  const coil = Array.from({ length: 990 }, (_, i) => {
    const u = i / 989,
      a = u * 26 * tau;
    return (
      f(-292 - 181 * u - 21 * cos(a)) +
      " " +
      f(-100 + 280 * u + 123 * sin(PI * u) + 18 * sin(a))
    );
  }).join("L");
  let out =
    p("M-640 66 C-482 58 -538 209 -458 181", "none", scarlet, 9) +
    p("M" + coil, "none", scarlet, 4.7);
  out += repeat(13, (i) =>
    line(-308 + 5 * i, 193 + i * 2.8, 306 - i * 13, 193 + i * 2.8, ink, 1.6),
  );
  out +=
    p(body, ink) +
    p(
      "M-286 134Q-270 122 -220 122H209Q274 122 287 135M-281 169H283M-272 183H270",
      "none",
      paper,
      2.8,
    );
  for (const sign of [1, -1]) {
    const side =
      repeat(22, (i) =>
        p(
          `M${160 + i * 1.6} ${-100 + i * 5} Q${175 + i * 2} 40 ${241 + i * 1.6} 116`,
          "none",
          paper,
          1.25,
        ),
      ) +
      p("M204 57 Q236 103 274 121L249 113Z", paper) +
      p("M-150 -126V-175L-127 -181L-116 -134Z", ink) +
      line(-144, -134, -142, -166, paper, 2.5) +
      p(cap, ink) +
      repeat(8, (i) =>
        line(
          -321 + i * 0.5,
          -82 - i * 5.5,
          -199 - i * 2,
          -98 - i * 5.5,
          paper,
          i === 0 ? 3 : 1.3,
        ),
      );
    out += g("scale(" + sign + " 1)", side);
  }
  out +=
    p(hand, ink) +
    repeat(15, (i) =>
      p(
        `M${-300 + i * 4} ${-148 - i * 4} C-254 ${-258 + i * 2.8} 229 ${-258 + i * 2.8} ${300 - i * 3} ${-148 - i * 4}`,
        "none",
        paper,
        i === 1 ? 3.6 : 1.3,
      ),
    );
  out += p(
    "M-198 -183Q-166 -205 18 -202Q127 -200 161 -191Q-33 -197 -198 -183Z",
    paper,
  );
  out +=
    circle(0, -2, 151, ink, paper, 3) +
    circle(0, -2, 142, ink, paper, 1.6) +
    circle(0, -2, 130, paper) +
    circle(0, -2, 124, ink) +
    circle(0, -2, 75, paper) +
    circle(0, -2, 68, ink) +
    circle(0, -2, 60, paper);
  for (let i = 0; i < 10; i++) {
    const a = ((-5 - i * 29) * PI) / 180;
    const x = 100 * cos(a),
      y = 100 * sin(a) - 2;
    out +=
      circle(x, y, 20, paper) +
      circle(x, y, 16, ink) +
      circle(x, y, 13, paper) +
      t(String((i + 1) % 10), "bold", x, f(y + 7), 19, ink, "center");
  }
  out +=
    p("M111 33L151 64L135 83L95 55Z", ink, paper, 3) +
    line(-42, -22, 42, -22, ink, 2) +
    line(-42, 19, 42, 19, ink, 2) +
    t("OFJ", "serif", 0, 11, 37, ink, "center");
  return out;
}
function ledger(i) {
  const dark = i === 1,
    bg = dark ? scarlet : paper,
    fg = dark ? paper : ink,
    accent = dark ? paper : scarlet;
  const center = (str, face, y, sz, color = fg, track = 0, max = 956) =>
    t(str, face, 540, y, sz, color, "center", track, max);
  let s =
    rect(54, 46, 972, 4, fg) +
    rect(54, 54, 972, 1.8, fg) +
    t("Only Four Jobs", "italic", 56, 124, 67, fg, "left", -1.4) +
    t(
      ["The Profile", "The Tell", "The Split", "The Blind Spot"][i],
      "serif",
      1024,
      119,
      46,
      fg,
      "right",
    ) +
    rect(54, 150, 972, 2, fg);
  if (i === 0) {
    s += center(
      "THE  FOUR  ARCHETYPES     /     NO.  04",
      "mono",
      228,
      25,
      accent,
      2,
    );
    s += g("translate(540 574) scale(1.12)", telephone());
    s += center("Hot Person", "italic", 1058, 264, ink, -6, 950);
    s += center(jobs["hot-person"].caption.join(" "), "serif", 1173, 63, ink, -0.7);
  } else if (i === 1) {
    s += center("YOU AGREED", "mono", 285, 28, fg, 4);
    s += lines(
      ["“I check the", "guest list before", "I check the date.”"],
      "italic",
      540,
      515,
      157,
      162,
      fg,
      "center",
      -3,
      959,
    );
    s += center("*", "serif", 990, 109, fg);
    s += lines(
      [
        "You read a room before you enter it.",
        "Half the time, you put it together.",
      ],
      "serif",
      540,
      1055,
      62,
      71,
      fg,
      "center",
      -0.7,
    );
  } else if (i === 2) {
    s +=
      center("Three references.", "serif", 351, 130, fg, -3) +
      center("Three different jobs.", "italic", 490, 130, accent, -3);
    for (let j = 0; j < 3; j++) {
      s +=
        line(57, 583 + j * 145, 1023, 583 + j * 145, ink, 1.7) +
        t(sources[j], "serif", 64, 682 + j * 145, 57, ink) +
        t(findings[j], "italic", 1017, 689 + j * 145, 96, ink, "right", -2);
    }
    s +=
      line(57, 1018, 1023, 1018, ink, 1.7) +
      lines(
        ["On X, you ship on Friday.", "On GitHub, you ask who’s on call."],
        "serif",
        540,
        1102,
        53,
        61,
        fg,
        "center",
        -0.5,
      );
  } else {
    s += g("translate(540 362) scale(.58)", telephone());
    s += lines(
      ["They liked you.", "Did they like", "the product?"],
      "italic",
      540,
      698,
      154,
      150,
      ink,
      "center",
      -3.4,
    );
    s += lines(
      [
        "Let someone else run the second demo.",
        "See if the buyer comes back for a third.",
      ],
      "serif",
      540,
      1111,
      54,
      61,
      ink,
      "center",
      -0.5,
    );
  }
  s +=
    rect(54, 1230, 972, 2, fg) +
    t(domain, "mono", 57, 1291, 29, fg) +
    t("0" + (i + 1) + " / 04", "mono", 1023, 1291, 28, fg, "right") +
    star(540, 1280, 24, accent, 12, 0.38);
  return root(bg, s);
}
module.exports = { ledger };

// A family of projected rings. Each reading uses its own recurring geometry.
const black = "#0a0d14",
  ice = "#ebf2fc",
  lilac = "#b5bcd0";
function spectrum(kind, small = false) {
  const N = small ? 54 : 126,
    steps = small ? 72 : 130;
  const strokes = [];
  const colors = [
    ["#a51126", jobs["hot-person"].color, "#ffc3c7", "#ff4f49", "#c00024"],
    ["#408936", jobs["slop-cannon"].color, "#edffbc", "#a5e527", "#438447"],
    [jobs.sre.color, "#50baff", "#bbfaff", "#728fff", "#273eae"],
  ][kind];
  for (let n = 0; n < N; n++) {
    const u = (n / N) * tau,
      C = cos(u),
      S = sin(u),
      phi = kind === 0 ? u * 1.5 : kind === 1 ? u * 2 : u * 3;
    const a = kind === 0 ? 240 : kind === 1 ? 215 : 211;
    const path = [];
    for (let j = 0; j < steps; j++) {
      const v = (tau * j) / steps;
      const w = kind === 1 ? 1 + 0.24 * cos(v * 3 + phi) : 1;
      let radial = 164 * cos(v) * cos(phi) - 55 * sin(v) * sin(phi);
      let z = 164 * cos(v) * sin(phi) + 55 * sin(v) * cos(phi);
      if (kind === 1) {
        radial = 168 * w * cos(v);
        z = 140 * w * sin(v);
      }
      if (kind === 2) {
        radial = 130 * cos(v);
        z = 146 * sin(v);
      }
      const r = a + radial,
        angle = kind === 1 ? -0.48 : kind === 2 ? 0.22 : -0.33;
      const X = r * C,
        Y =
          r * S * (kind === 0 ? 0.54 : 0.67) +
          z * 0.93 +
          (kind === 0
            ? 52 * sin(2 * u + 0.3)
            : kind === 1
              ? 43 * cos(3 * u)
              : 23 * cos(5 * u));
      path.push(
        f(X * cos(angle) - Y * sin(angle)) +
          " " +
          f(Y * cos(angle) + X * sin(angle)),
      );
    }
    const pos = (0.5 + 0.49 * cos(u * 2 + 0.25)) * 4,
      idx = Math.floor(pos);
    const rgb = (code) =>
      [1, 3, 5].map((k) => parseInt(code.slice(k, k + 2), 16));
    const raw = rgb(colors[idx]),
      dest = rgb(colors[idx + 1]);
    const color =
      "#" +
      raw
        .map((v, k) =>
          Math.round(v + (dest[k] - v) * (pos - idx))
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
    strokes.push({
      z: S,
      shape: p("M" + path.join("L") + "Z", "none", color, small ? 4.3 : 2.05),
    });
  }
  return strokes
    .sort((a, b) => a.z - b.z)
    .map((s) => s.shape)
    .join("");
}
function signal(i) {
  let s =
    '<defs><pattern id="pin" width="27" height="27" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.4" fill="#394052"/></pattern></defs>' +
    rect(0, 0, 1080, 1350, "url(#pin)");
  const accentRed = "#ff716e",
    tag = (str, y) => t(str, "mono", 58, y, 29, accentRed, "left", 1.2);
  s +=
    repeat(4, (k) =>
      g(
        "translate(" + (69 + k * 14) + " 61) skewX(-18)",
        rect(0, 0, 8, 42, accentRed),
      ),
    ) +
    t("Only Four Jobs", "bold", 145, 98, 45, ice, "left", -2) +
    t("0" + (i + 1) + "   /   04", "mono", 1021, 95, 30, lilac, "right");
  const plus = (x, y) =>
    line(x - 10, y, x + 10, y, lilac, 2) + line(x, y - 10, x, y + 10, lilac, 2);
  if (i === 0) {
    s += plus(62, 202) + plus(1018, 202) + plus(62, 822) + plus(1018, 822);
    s += g("translate(544 528) scale(1.075)", spectrum(0));
    s +=
      tag("01    PRIMARY TYPE", 933) +
      t("Hot Person", "medium", 50, 1103, 194, ice, "left", -13, 972, true) +
      t(jobs["hot-person"].caption.join(" "), "sans", 57, 1195, 48, ice, "left", -1.9, 964);
  } else if (i === 1) {
    s += tag("02    YOU AGREED", 239);
    s += lines(
      ["“I check the", "guest list before", "I check the date.”"],
      "medium",
      57,
      403,
      126,
      133,
      ice,
      "left",
      -7,
      971,
    );
    const wave = (j) =>
      "M" +
      Array.from({ length: 161 }, (_, k) => {
        const x = k / 160,
          u = j / 48;
        return (
          f(x * 1078) +
          " " +
          f(
            900 +
              Math.sin(x * 8.5 + u * 3.8) * Math.sin(PI * x) ** 2 * 119 +
              (u - 0.5) * 87,
          )
        );
      }).join("L");
    s += repeat(49, (j) =>
      p(wave(j), "none", j % 4 === 0 ? "#ffacb1" : "#ff464d", 2),
    );
    s += lines(
      [
        "You read a room before you enter it.",
        "Half the time, you put it together.",
      ],
      "sans",
      57,
      1130,
      51,
      65,
      ice,
      "left",
      -1.9,
    );
  } else if (i === 2) {
    s += tag("03    THREE READINGS", 215);
    for (let j = 0; j < 3; j++) {
      let y = 273 + j * 253;
      s +=
        line(58, y, 1022, y, "#555766", 2) +
        g("translate(195 " + (y + 122) + ") scale(.315)", spectrum(j, true)) +
        t(sources[j].toUpperCase(), "mono", 377, y + 84, 29, lilac) +
        t(findings[j], "medium", 370, y + 181, 101, ice, "left", -6.5, 650);
    }
    s +=
      line(58, 1034, 1022, 1034, "#555766", 2) +
      lines(
        ["On X, you ship on Friday.", "On GitHub, you ask who’s on call."],
        "sans",
        58,
        1128,
        47,
        62,
        ice,
        "left",
        -1.7,
      );
  } else {
    s += tag("04    BLIND SPOT", 221);
    s += g("translate(535 536) scale(.9 .78)", spectrum(0));
    s +=
      rect(0, 801, 1080, 425, black) +
      lines(
        ["They liked you.", "Did they like the product?"],
        "medium",
        56,
        915,
        104,
        109,
        ice,
        "left",
        -6,
        969,
      );
    s += lines(
      [
        "Let someone else run the second demo.",
        "See if the buyer comes back for a third.",
      ],
      "sans",
      58,
      1138,
      48,
      58,
      lilac,
      "left",
      -1.7,
    );
  }
  s +=
    line(58, 1242, 1022, 1242, "#555766", 2) +
    t(domain, "mono", 58, 1304, 32, ice) +
    repeat(4, (k) =>
      rect(837 + k * 49, 1278, 38, 23, k <= i ? accentRed : "#414553"),
    );
  return root(black, s);
}
module.exports.signal = signal;

const jet = "#15120f",
  blush = "#ffc8da",
  hot = jobs["hot-person"].color;
function portrait(file) {
  const art = fs.readFileSync(path.join(__dirname, "art", file), "base64");
  return (
    '<image x="0" y="447" width="1080" height="566" preserveAspectRatio="xMidYMid slice" xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="data:image/png;base64,' +
    art +
    '"/>'
  );
}
// Four overlapping exposures of the original portraits for the hidden verdict.
function smoothPortrait() {
  const layers = Object.values(jobs)
    .map(
      (job, i) =>
        '<g opacity="' +
        1 / (i + 1) +
        '">' +
        portrait(job.art + ".png") +
        "</g>",
    )
    .join("");
  return (
    '<defs><filter id="mono" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.6" intercept="-0.24"/><feFuncG type="linear" slope="1.6" intercept="-0.24"/><feFuncB type="linear" slope="1.6" intercept="-0.24"/></feComponentTransfer></filter></defs><g filter="url(#mono)">' +
    layers +
    "</g>"
  );
}
function press(i, variant = "hot-person", art = null, total = 4) {
  const night = i === 0 && variant === "signal";
  const smooth = variant === "smooth";
  const job = smooth
    ? {
        title: "Smooth",
        color: "#deddd5",
        ink: "#171715",
        caption: ["You answered like you’re all four."],
      }
    : jobs[night ? "hot-person" : variant];
  const bg = night ? black : [job.color, blush, jet, hot][i],
    fg = night ? "#91ecff" : i === 0 ? job.ink : i === 2 ? blush : jet;
  const strip = (s, y, size, color = fg, w = 986, x = 47) =>
    t(s, "poster", x, y, size, color, "left", -size * 0.022, w, true);
  let s =
    t("ONLY FOUR JOBS", "heavy", 49, 80, 43, fg, "left", -2) +
    (i === 0 ? "" : t("0" + (i + 1) + " / 0" + total, "heavy", 1030, 80, 41, fg, "right", -2)) +
    rect(47, 108, 986, 6, fg);
  if (i === 0) {
    s +=
      strip(job.title.toUpperCase(), 404, 313) +
      (smooth
        ? smoothPortrait()
        : portrait(
            night ? "hot-person-signal.png" : (art ?? job.art) + ".png",
          ));
    // Keep each punchline together and size both lines to the wider one.
    const caption = job.caption;
    const width = Math.max(...caption.map((line) =>
      fonts.heavy.getAdvanceWidth(line, 100, { kerning: true, letterSpacing: -0.05 })));
    const size = smooth ? 68 : Math.min(caption.length === 1 ? 102 : 94, 98600 / width);
    const leading = size * 1.04;
    const baseline = 1136 + size * 0.32 - (caption.length - 1) * leading / 2;
    s += lines(caption, "heavy", 47, smooth ? 1170 : baseline, size, leading,
      night ? ice : fg, "left", smooth ? -3 : -size * 0.05, 986);
  } else if (i === 1) {
    s +=
      strip("I CHECK THE", 368, 266) +
      strip("GUEST LIST", 622, 269) +
      strip("BEFORE I CHECK", 857, 245) +
      strip("THE DATE.", 1080, 233, jet, 776);
    s += star(934, 980, 118, jet, 13, 0.5) + circle(934, 980, 29, blush);
    s += lines(
      [
        "You read a room before you enter it.",
        "Half the time, you put it together.",
      ],
      "bold",
      50,
      1169,
      52,
      58,
      jet,
      "left",
      -2.6,
    );
  } else if (i === 2) {
    const colors = [hot, jobs["slop-cannon"].color, "#5888ff"];
    for (let j = 0; j < 3; j++) {
      const y = 183 + 303 * j;
      s += t(
        sources[j].toUpperCase(),
        "bold",
        49,
        y,
        42,
        colors[j],
        "left",
        -1,
      );
      if (j === 2) {
        s += strip("SRE", y + 199, 210, colors[j], 338);
        s += repeat(4, (k) =>
          g(
            "translate(" + (462 + k * 148) + " " + (y + 21) + ")",
            p("M0 0H75L128 89L75 178H0L53 89Z", colors[j]),
          ),
        );
      } else s += strip(findings[j].toUpperCase(), y + 199, 210, colors[j]);
      if (j < 2) s += rect(47, y + 231, 986, 3, fg);
    }
    s += lines(
      ["On X, you ship on Friday.", "On GitHub, you ask who’s on call."],
      "bold",
      49,
      1147,
      54,
      65,
      blush,
      "left",
      -2.4,
    );
  } else {
    s += strip("THEY LIKED YOU.", 322, 204);
    s +=
      p("M0 552Q540 174 1080 552Q540 930 0 552Z", blush) +
      circle(540, 552, 185, jet) +
      star(540, 552, 129, blush, 8, 0.32);
    s += strip("DID THEY LIKE", 946, 188) + strip("THE PRODUCT?", 1120, 183);
    s += lines(
      [
        "Let someone else run the second demo.",
        "See if the buyer comes back for a third.",
      ],
      "bold",
      47,
      1180,
      48,
      52,
      jet,
      "left",
      -2.2,
    );
  }
  s +=
    rect(47, 1259, 986, 6, fg) +
    t(domain + "  ·  @yrechtman", "heavy", 50, 1320, 39, fg, "left", -2);
  if (i !== 0)
    s += t(
      ["", "THE TELL", "THE SPLIT", "THE BLIND SPOT"][i],
      "heavy",
      1030,
      1320,
      37,
      fg,
      "right",
      -1.8,
    );
  return root(bg, s);
}
module.exports.press = press;
