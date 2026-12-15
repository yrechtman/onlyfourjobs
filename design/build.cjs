const { Resvg } = require("@resvg/resvg-js");
const fs = require("node:fs");
const path = require("node:path");
const { ledger, signal, press } = require("./cards.cjs");
const dest = path.resolve(__dirname, "../dist");
fs.mkdirSync(path.join(dest, "cards"), { recursive: true });
const descriptions = [
  "Hot Person. You’re the reason they took the meeting.",
  "I check the guest list before I check the date. You read a room before you enter it. Half the time, you put it together.",
  "Quiz — Hot Person. Twitter / X — Slop Cannon. GitHub — SRE. On X, you ship on Friday. On GitHub, you ask who’s on call.",
  "They liked you. Did they like the product? Let someone else run the second demo. See if the buyer comes back for a third.",
];
const styles = [
  {
    name: "Quarterly",
    draw: ledger,
    pitch:
      "A business magazine profile in four pages. Give each job an object you’d recognize across a room.",
  },
  {
    name: "Signal",
    draw: signal,
    pitch:
      "A different waveform for each job. Lay the three readings side by side so you can see where your personas diverge.",
  },
  {
    name: "Poster",
    draw: press,
    pitch:
      "A street poster for your working style. One bold image and a headline you can read from a screenshot.",
  },
];
const render = (svg) => new Resvg(svg).render().asPng();
const studies = styles.map(({ name, pitch, draw }) => ({
  name,
  pitch,
  cards: descriptions.map((alt, i) => {
    const file =
      name.toLowerCase() +
      "-0" +
      (i + 1) +
      "-" +
      ["verdict", "tell", "split", "blind-spot"][i] +
      ".png";
    const image = render(draw(i));
    fs.writeFileSync(path.join(dest, "cards", file), image);
    return {
      file,
      alt,
      url: "data:image/png;base64," + image.toString("base64"),
    };
  }),
}));
const html = fs
  .readFileSync(path.join(__dirname, "gallery.html"), "utf8")
  .replace("/*STUDIES*/", () => JSON.stringify(studies));
fs.writeFileSync(path.join(dest, "index.html"), html);
// Keep the individual illustrations and card typography inside each cover.
function comparison(drawings, scale, gap, columns = drawings.length) {
  const width = 1080 * scale;
  const height = 1350 * scale;
  const covers = drawings
    .map((svg, i) => {
      const contents = svg.replace(/<svg [^>]*>/, "").replace("</svg>", "");
      const x = gap + (i % columns) * (width + gap);
      const y = gap + Math.floor(i / columns) * (height + gap);
      return (
        '<defs><clipPath id="bound' +
        i +
        '"><rect width="1080" height="1350"/></clipPath></defs>' +
        '<g transform="translate(' +
        x +
        " " +
        y +
        ") scale(" +
        scale +
        ')" clip-path="url(#bound' +
        i +
        ')">' +
        contents +
        "</g>"
      );
    })
    .join("");
  return render(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      ((width + gap) * columns + gap) +
      '" height="' +
      ((height + gap) * Math.ceil(drawings.length / columns) + gap) +
      '"><rect width="100%" height="100%" fill="#e6e5df"/>' +
      covers +
      "</svg>",
  );
}
fs.writeFileSync(
  path.join(dest, "covers.png"),
  comparison(
    styles.map(({ draw }) => draw(0)),
    0.5,
    27,
  ),
);
const night = press(0, "signal");
fs.writeFileSync(path.join(dest, "signal-poster.png"), render(night));
fs.writeFileSync(
  path.join(dest, "hot-person.png"),
  comparison([press(0), night], 0.6, 24),
);

const jobs = require("./archetypes.json");
const covers = Object.keys(jobs).map((key) => {
  const svg = press(0, key);
  fs.mkdirSync(path.join(dest, "jobs"), { recursive: true });
  fs.writeFileSync(path.join(dest, "jobs", key + ".png"), render(svg));
  return svg;
});
fs.writeFileSync(
  path.join(dest, "archetypes.png"),
  comparison(covers, 0.5, 18, 2),
);

// Embed just the four verdicts so the mobile quiz works offline.
const posters = Object.fromEntries(
  Object.entries(jobs).map(([id, job]) => {
    const card = fs.readFileSync(path.join(dest, "jobs", id + ".png"));
    return [
      job.title,
      {
        url: "data:image/png;base64," + card.toString("base64"),
        filename: "onlyfourjobs-" + id + ".png",
        caption: job.copy.join(" "),
      },
    ];
  }),
);
const prototype = fs.readFileSync(
  path.join(__dirname, "../prototype/quiz.html"),
  "utf8",
);
const quiz = prototype.replace(/\/\*POSTERS\*\/\s*null/, () =>
  JSON.stringify(posters),
);
fs.writeFileSync(path.join(dest, "quiz.html"), quiz);

const alternate = press(0, "slop-cannon", "slop-cannon-solo");
fs.writeFileSync(path.join(dest, "slop-cannon-solo.png"), render(alternate));
fs.writeFileSync(
  path.join(dest, "slop-cannon-study.png"),
  comparison([alternate, press(0, "slop-cannon")], 0.6, 24),
);
