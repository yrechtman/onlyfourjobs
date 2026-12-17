// Public, read-only probes. No browser sessions, simulated plays or model calls.
const { Script } = require("node:vm");
const { createHash } = require("node:crypto");
const origin = "https://onlyfourjobs.com";

async function probe(request = fetch) {
  const get = (path, init) => request(origin + path, {
    signal: AbortSignal.timeout(12000), redirect: "error", ...init,
  });
  async function checkPage(path, title, width, height, filename) {
    const response = await get(path);
    if (!response.ok) return "HTTP " + response.status;
    const html = await response.text();
    if (!html.includes(`<title>${title}</title>`) || !html.includes('id="stage"'))
      return "Quiz missing";
    const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    if (!script?.includes("window.startQuizStats = function") || !script.includes("/api/runs"))
      return "Recorder missing";
    // Parse the shipped bundle without running downloaded JavaScript.
    new Script(script);
    const images = [...html.matchAll(/property="og:image" content="([^"]+)"/g)];
    const url = images[0]?.[1];
    const hash = url?.match(/-([a-f0-9]{12})\.png$/)?.[1];
    if (images.length !== 1 || !hash || url !== origin + "/assets/" + filename + "-" + hash + ".png" ||
        !html.includes(`name="twitter:image" content="${url}"`) ||
        !html.includes(`property="og:url" content="${origin + path}"`) ||
        !html.includes(`rel="canonical" href="${origin + path}"`))
      return "Preview metadata";
    const image = await get(new URL(url).pathname);
    if (!image.ok) return "Preview HTTP " + image.status;
    const png = Buffer.from(await image.arrayBuffer());
    if (png.length < 24 || png.readUInt32BE(16) !== width || png.readUInt32BE(20) !== height ||
        createHash("sha256").update(png).digest("hex").slice(0, 12) !== hash)
      return "Preview mismatch";
  }
  const checks = {
    Homepage: () => checkPage("/", "Only Four Jobs", 1200, 630, "only-four-jobs"),
    "Chat preview": () => checkPage("/play", "There Are Only Four Jobs", 1120, 720, "only-four-jobs-play"),
    async "Older quiz tabs"() {
      // Exercise the missing-hash rewrite with the poster from the beta report.
      for (const [file, type] of [
        ["hot-person-1080-40c9e45a368f.webp", "image/webp"],
        ["hot-person-4626e6fa8344.png", "image/png"],
      ]) {
        const r = await get("/assets/" + file, { method: "HEAD" });
        if (!r.ok) return file + " HTTP " + r.status;
        if (r.headers.get("content-type") !== type) return "Expected " + type;
      }
    },
    async "Quiz API"() {
      // GET should reach the POST-only handler without writing an analytics row.
      const r = await get("/api/runs");
      if (r.status !== 405 || r.headers.get("allow") !== "POST") return "Unexpected HTTP " + r.status;
    },
    async "Agent API"() {
      const r = await get("/mcp", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      });
      if (!r.ok) return "HTTP " + r.status;
      const tools = (await r.json()).result?.tools;
      if (!["take_quiz", "submit_answers"].every(name => tools?.some(t => t.name === name)))
        return "Tools missing";
    },
  };
  return Promise.all(Object.entries(checks).map(async ([name, run]) => {
    const start = Date.now();
    let error;
    try { error = await run(); }
    catch (e) {
      error = e.name === "TimeoutError" ? "Timeout" : e.name === "SyntaxError" ? "Invalid response" : "Unreachable";
    }
    return { name, error: error || null, ms: Date.now() - start };
  }));
}

if (require.main === module) {
  probe().then(results => {
    console.table(results);
    if (results.some(r => r.error)) process.exitCode = 1;
  });
}
module.exports = { probe };
