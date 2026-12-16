const { Client } = require("pg");
const fs = require("node:fs");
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
    }
  } finally {
    await client.end();
  }
}
main().catch((e) => {
  console.error("Quiz database unavailable", e.code || "Check DATABASE_URL");
  process.exitCode = 1;
});
