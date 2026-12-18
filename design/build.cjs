const { Resvg } = require("@resvg/resvg-js");
const fs = require("node:fs");
const path = require("node:path");
const { ledger, signal, press } = require("./cards.cjs");
const dest = path.resolve(__dirname, "../dist");
fs.mkdirSync(path.join(dest, "cards"), { recursive: true });
const jobs = require("./archetypes.json");
const descriptions = [
  "Hot Person. " + jobs["hot-person"].caption.join(" "),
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

const covers = Object.keys(jobs).map((key) => {
  const svg = press(0, key, null, 5);
  fs.mkdirSync(path.join(dest, "jobs"), { recursive: true });
  fs.writeFileSync(path.join(dest, "jobs", key + ".png"), render(svg));
  return svg;
});
fs.writeFileSync(
  path.join(dest, "archetypes.png"),
  comparison(covers, 0.5, 18, 2),
);

// Keep the fifth cover off the public comparison sheet and quiz masthead.
fs.writeFileSync(
  path.join(dest, "jobs/smooth.png"),
  render(press(0, "smooth", null, 5)),
);
const verdicts = {
  ...jobs,
  smooth: { title: "Smooth", caption: ["You answered like you’re all four."] },
};
const posters = Object.fromEntries(
  Object.entries(verdicts).map(([id, job]) => {
    const card = fs.readFileSync(path.join(dest, "jobs", id + ".png"));
    return [
      job.title,
      {
        url: "data:image/png;base64," + card.toString("base64"),
        filename: "onlyfourjobs-" + id + ".png",
        caption: job.caption.join(" "),
      },
    ];
  }),
);
const readQuiz = (name) =>
  fs.readFileSync(path.join(__dirname, "../prototype", name), "utf8");
const fontFiles = [
  ["Inter", 500],
  ["Inter", 600],
  ["Inter", 800],
  ["Anton", 400],
  ["IBM Plex Mono", 500],
].map(([family, weight]) => {
  const slug = family.toLowerCase().replaceAll(" ", "-");
  const file = path.join(
    __dirname,
    "../node_modules/@fontsource",
    slug,
    "files",
    slug + "-latin-" + weight + "-normal.woff2",
  );
  return { family, weight, file, slug };
});
const faces = fontFiles
  .map(({ family, weight, file }) => {
    return `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync(file, "base64")}) format("woff2")}`;
  })
  .join("\n");
const partySheet = fs.readFileSync(path.join(__dirname, "art/launch-party.webp"));
function quizPage(posters, faces, track = false, web = false, matches = null, partyUrl = null) {
  const css =
    readQuiz("quiz.css").replace("/*FONTS*/", () => faces) +
    (web ? readQuiz("github.css") : "");
  const xPilot =
    web &&
    track &&
    process.env.VERCEL_ENV === "production" &&
    process.env.X_PILOT === "1" &&
    Boolean(process.env.X_BEARER_TOKEN);
  // One profile: GitHub and X shape the result. Off unless PROFILE=1 in production.
  const unified =
    web &&
    track &&
    process.env.VERCEL_ENV === "production" &&
    process.env.PROFILE === "1";
  // A fresh agent link loads the very same readers as this build of the
  // quiz. Ordinary deck and PNG visits do not load or run any of them.
  if (web) {
    const readers = ["game.js", "evidence.js", "stash.js", "github.js",
      ...(xPilot ? ["x.js"] : []), "profile.js", "portrait.js", "agent-profile.js"];
    fs.writeFileSync(path.join(dest, "web", "agent-profile.js"),
      unified ? readers.map(readQuiz).join("\n") : "export default async () => null;\n");
  }
  const scripts = [
    "game.js",
    "evidence.js",
    "results.js",
    ...(track ? ["telemetry.js"] : []),
    ...(web ? ["stash.js", "github.js"] : []),
    ...(web && track ? ["portrait.js"] : []),
    ...(xPilot ? ["x.js"] : []),
    ...(unified ? ["profile.js"] : []),
    "quiz.js",
  ]
    .map(readQuiz)
    .join("\n")
    // Embed the same text as /agent so the copy runs in the tap, even on Safari.
    .replace("/*AGENT_PROMPT*/ null", () => web
      ? JSON.stringify(require("../agent/quiz.cjs").pastePrompt()).replaceAll("<", "\\u003c")
      : "null")
    .replace("/*QUIZ_BUILD*/ null", () => JSON.stringify(
      /^[a-f0-9]{40}$/.test(process.env.VERCEL_GIT_COMMIT_SHA || "")
        ? process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 12) : null,
    ))
    .replace("../design/art/launch-party.webp", () => partyUrl || "data:image/webp;base64," + partySheet.toString("base64"))
    .replace(/\/\*POSTERS\*\/\s*null/, () => JSON.stringify(posters))
    .replace(/\/\*MATCHES\*\/\s*null/, () => JSON.stringify(matches));
  return readQuiz("quiz.html")
    .replace(
      /<link rel="stylesheet" href="quiz.css"\s*\/?>/,
      () => "<style>" + css + "</style>",
    )
    .replace(
      /<script src="game.js"[\s\S]*?<script src="quiz.js"><\/script>/,
      () => "<script>" + scripts + "</script>",
    );
}
fs.writeFileSync(path.join(dest, "quiz.html"), quizPage(posters, faces));
require("./web.cjs")(dest, posters, fontFiles, quizPage, partySheet);

const alternate = press(0, "slop-cannon", "slop-cannon-solo");
fs.writeFileSync(path.join(dest, "slop-cannon-solo.png"), render(alternate));
fs.writeFileSync(
  path.join(dest, "slop-cannon-study.png"),
  comparison([alternate, press(0, "slop-cannon")], 0.6, 24),
);
