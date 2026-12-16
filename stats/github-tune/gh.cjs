// Search-API-only GitHub client. The sandbox blocks users/ and events/ endpoints.
const { execFileSync } = require("child_process");
let last = 0;
async function search(kind, params) {
  const wait = last + 2300 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const args = ["api", "-X", "GET", "search/" + kind];
  for (const [k, v] of Object.entries(params)) args.push("-f", k + "=" + v);
  for (let tries = 0; tries < 4; tries++) {
    try {
      return JSON.parse(execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
    } catch (e) {
      const msg = String(e.stderr || e.message);
      if (/rate limit|secondary|403|502|abuse/i.test(msg)) {
        await new Promise((r) => setTimeout(r, 20000 * (tries + 1)));
        continue;
      }
      if (/422/.test(msg)) return { total_count: 0, items: [] };
      throw e;
    }
  }
  return { total_count: 0, items: [], failed: true };
}
module.exports = { search };
