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
const scale = 0.5;
const covers = styles
  .map(({ draw }, i) => {
    const contents = draw(0)
      .replace(/<svg [^>]*>/, "")
      .replace("</svg>", "");
    return (
      '<g transform="translate(' +
      (27 + i * 565) +
      " 27) scale(" +
      scale +
      ')">' +
      contents +
      "</g>"
    );
  })
  .join("");
fs.writeFileSync(
  path.join(dest, "covers.png"),
  render(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1724" height="729"><rect width="100%" height="100%" fill="#e6e5df"/>' +
      covers +
      "</svg>",
  ),
);
