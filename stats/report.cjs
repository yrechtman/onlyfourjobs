const { Client } = require("pg");
const fs = require("node:fs");
const launchEdits = `SELECT version, verdict, edit, count(*) AS picks,
  count(*) FILTER (WHERE pos = 1) AS first_pick,
  count(*) FILTER (WHERE answers->13->>'sent' = 'true') AS player_sent
FROM quiz.runs
CROSS JOIN LATERAL jsonb_array_elements_text(answers->13->'edits') WITH ORDINALITY AS e(edit, pos)
WHERE version = 4 AND verdict IS NOT NULL
GROUP BY version, verdict, edit
ORDER BY version, verdict, edit`;
async function main() {
  const init = process.argv.includes("--init");
  const connectionString = init
    ? process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
    : process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Missing database configuration");
  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 10000,
  });
  await client.connect();
  try {
    if (init) {
      await client.query(fs.readFileSync(__dirname + "/schema.sql", "utf8"));
      await client.query(
        fs.readFileSync(__dirname + "/github-limit.sql", "utf8"),
      );
      await client.query(fs.readFileSync(__dirname + "/x-limit.sql", "utf8"));
      await client.query(
        fs.readFileSync(__dirname + "/work-limit.sql", "utf8"),
      );
      await client.query(
        fs.readFileSync(__dirname + "/profile-limit.sql", "utf8"),
      );
      await client.query(fs.readFileSync(__dirname + "/tracking.sql", "utf8"));
      console.log("Quiz schema ready");
    } else {
      for (const view of [
        "daily",
        "results",
        "work_results",
        "progress",
        "launch",
        "speed",
        "choices",
        "cards",
      ]) {
        console.log(view);
        const { rows } = await client.query(
          "SELECT * FROM quiz." +
            view +
            " ORDER BY 1 " +
            (view === "daily" ? "DESC" : "ASC") +
            ",2 LIMIT 100",
        );
        console.table(rows);
      }
      console.log("launch edits");
      console.table((await client.query(launchEdits)).rows);
    }
  } finally {
    await client.end();
  }
}
if (require.main === module) {
  main().catch((e) => {
    console.error("Quiz database unavailable", e.code || "Check DATABASE_URL");
    process.exitCode = 1;
  });
}
module.exports = { launchEdits };
