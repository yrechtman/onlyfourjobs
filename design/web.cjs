// The hosted quiz only needs small portraits to start. Keep original PNGs for sharing.
const { createCanvas, Image } = require("@napi-rs/canvas");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

function buildWeb(dest, posters, fontFiles, quizPage, partySheet) {
  const dir = path.join(dest, "web");
  const assets = path.join(dir, "assets");
  fs.mkdirSync(assets, { recursive: true });
  const art = path.join(dir, "art");
  fs.mkdirSync(art, { recursive: true });
  function asset(name, ext, data) {
    const hash = createHash("sha256").update(data).digest("hex").slice(0, 12);
    const url = "assets/" + name + "-" + hash + "." + ext;
    fs.writeFileSync(path.join(dir, url), data);
    // A tab opened before a deploy can request its first poster minutes later.
    // Vercel tries the exact hash first, then the same image and size in /art.
    if (ext === "png" || ext === "webp")
      fs.writeFileSync(path.join(art, name + "." + ext), data);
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
  const { wide, chat } = require("./brand.cjs")(dir);
  // A saved card can request the first, tightly cropped A2 image directly.
  // Serve the safe wide image even if the client won't follow image redirects.
  fs.writeFileSync(path.join(assets, "only-four-jobs-ef5566aeb26a.png"), wide);
  const partyUrl = asset("launch-party", "webp", partySheet);
  const html = quizPage(webPosters, faces, track, true, matches, partyUrl);
  // A query string still advertises the homepage's canonical URL. Give chat
  // shares their own page and image without redirecting or changing the quiz.
  const home = "https://onlyfourjobs.com/";
  function writePage(file, slug, title, image) {
    const imageUrl = home + asset("only-four-jobs" + (slug ? "-" + slug : ""), "png", image);
    const page = html.replace(/<head>[\s\S]*?<\/head>/, head => head
      .replaceAll('"' + home + '"', '"' + home + slug + '"')
      .replaceAll("Only Four Jobs</title>", title + "</title>")
      .replaceAll(/((?:og|twitter):title" content=")Only Four Jobs"/g, '$1' + title + '"')
      .replaceAll(home + "og.png", imageUrl)
      .replace(/(og:image:width" content=")\d+/, (_, prefix) => prefix + image.readUInt32BE(16))
      .replace(/(og:image:height" content=")\d+/, (_, prefix) => prefix + image.readUInt32BE(20)));
    fs.writeFileSync(path.join(dir, file), page);
  }
  writePage("index.html", "", "Only Four Jobs", wide);
  writePage("play.html", "play", "There Are Only Four Jobs", chat);
  fs.writeFileSync(path.join(dir, "robots.txt"), "User-agent: *\nAllow: /\n");
}
module.exports = buildWeb;
