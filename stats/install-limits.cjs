// Apply existing launch quotas in one transaction, without resetting usage.
const fs = require("node:fs");
const { Client } = require("pg");
const { budgets } = require("./pulse.cjs");

async function main() {
  const connectionString = process.env.DATABASE_URL_UNPOOLED;
  if (!connectionString || new URL(connectionString).hostname.includes("-pooler"))
    throw Error("Use a direct owner connection");
  const db = new Client({ connectionString, connectionTimeoutMillis: 10000 });
  await db.connect();
  try {
    await db.query("BEGIN");
    await db.query("SET LOCAL lock_timeout = '3s'");
    for (const key of ["github", "work", "profile", "x"])
      await db.query(fs.readFileSync(__dirname + "/" + key + "-limit.sql", "utf8"));
    const { rows } = await db.query(budgets);
    const { rows: [check] } = await db.query(`
      SELECT bool_and(has_function_privilege('quiz_writer', fn, 'EXECUTE')) AS allowed
      FROM unnest(ARRAY['quiz.reserve_x_read(text,text)', 'quiz.pause_x_reads()',
        'quiz.reserve_github_read(text)', 'quiz.reserve_profile_read(text)',
        'quiz.reserve_work_read(text)']) AS f(fn)`);
    if (!check.allowed || rows.length !== 4) throw Error("Missing quota or grant");
    await db.query("COMMIT");
    console.table(rows);
  } finally { await db.end(); }
}
main().catch(error => {
  console.error("Could not install limits", error.code || error.name);
  process.exitCode = 1;
});
