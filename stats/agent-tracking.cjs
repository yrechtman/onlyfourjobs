const { waitUntil } = require("@vercel/functions");
const database = require("./database.cjs");

// Log once at successful submission. Deck views, thumbnail requests, and
// downloads are not submissions. Do not persist the answer code or the tell.
function recordAgent(via, report) {
  if (process.env.VERCEL_ENV !== "production" || process.env.VERCEL !== "1" ||
      !process.env.DATABASE_URL) return;
  const values = [via, report.agent, report.id, Boolean(report.tell)];
  try {
    waitUntil(database().query("SELECT quiz.record_agent($1,$2,$3,$4)", values)
      .catch(() => console.warn("agent_write_failed")));
  } catch { console.warn("agent_write_failed"); }
}
module.exports = recordAgent;
