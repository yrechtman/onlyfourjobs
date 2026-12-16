// The hosted quiz only needs small portraits to start. Keep original PNGs for sharing.
const { createCanvas, Image } = require("@napi-rs/canvas");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

function buildWeb(dest, posters, fontFiles, quizPage) {
  const dir = path.join(dest, "web");
  const assets = path.join(dir, "assets");
  fs.mkdirSync(assets, { recursive: true });
  function asset(name, ext, data) {
    const hash = createHash("sha256").update(data).digest("hex").slice(0, 12);
    const url = "assets/" + name + "-" + hash + "." + ext;
    fs.writeFileSync(path.join(dir, url), data);
    return url;
  }
  const webPosters = {};
  for (const [title, { filename, caption }] of Object.entries(posters)) {
    const slug = filename.slice("onlyfourjobs-".length, -4);
    const png = fs.readFileSync(path.join(dest, "jobs", slug + ".png"));
    const img = new Image();
    img.src = png;
    function preview(width, quality) {
      const canvas = createCanvas(width, width * 1.25);
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return asset(
        slug + "-" + width,
        "webp",
        canvas.encodeSync("webp", quality),
      );
    }
    webPosters[title] = {
      filename,
      caption,
      thumb: preview(360, 80),
      preview: preview(1080, 90),
      url: asset(slug, "png", png),
    };
  }
  const faces = fontFiles
    .map(({ family, weight, file, slug }) => {
      const url = asset(slug + "-" + weight, "woff2", fs.readFileSync(file));
      return `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url("${url}") format("woff2")}`;
    })
    .join("\n");
  const track =
    Boolean(process.env.DATABASE_URL) &&
    (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production");
  // One pre-rendered match card per character. Only the player's is fetched.
  const matches = {};
  for (const m of require("./match.cjs").buildMatches())
    matches[m.name] = {
      url: asset("match-" + m.slug, "png", m.png),
      alt: m.alt,
    };
  // Both agent functions use this build's exact artwork. Old hashed assets
  // can coexist on disk, so looking up a filename by prefix is ambiguous.
  const covers = Object.fromEntries(
    Object.entries(webPosters).map(([title, { url, caption }]) => [title, { url, caption }]),
  );
  fs.writeFileSync(path.join(dest, "agent-art.json"), JSON.stringify({ covers, matches }));
  // A new preview gets a new URL on the next crawl. Keep /og.png for old links.
  const wide = require("./brand.cjs")(dir);
  const preview = asset("only-four-jobs", "png", wide);
  const html = quizPage(webPosters, faces, track, true, matches);
  fs.writeFileSync(
    path.join(dir, "index.html"),
    html.replaceAll("https://onlyfourjobs.com/og.png", "https://onlyfourjobs.com/" + preview),
  );
  fs.writeFileSync(path.join(dir, "robots.txt"), "User-agent: *\nAllow: /\n");
}
module.exports = buildWeb;
