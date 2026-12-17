// Run with the existing owner's direct connection, after schema.sql.
const fs = require("node:fs");
const { Client } = require("pg");
async function install() {
  const connectionString = process.env.DATABASE_URL_UNPOOLED;
  if (!connectionString || new URL(connectionString).hostname.includes("-pooler"))
    throw Error("Expected direct connection");
  const client = new Client({ connectionString, connectionTimeoutMillis: 10000 });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '3s'");
    await client.query(fs.readFileSync(__dirname + "/tracking.sql", "utf8"));
    const { rows: [ok] } = await client.query(`SELECT
      has_function_privilege('quiz_writer','quiz.record_play(uuid,int,smallint,smallint,int,jsonb,smallint,smallint,text,text,jsonb,boolean,smallint,smallint,boolean,boolean,text,jsonb)','EXECUTE') AS play,
      has_function_privilege('quiz_writer','quiz.record_agent(text,text,text,boolean)','EXECUTE') AS agent`);
    if (!ok.play || !ok.agent) throw Error("Missing grant");
    await client.query("COMMIT");
    console.log("Private play tracking installed. Writer has execute access only.");
  } finally { await client.end(); }
}
install().catch(err => { console.error("Tracking migration failed", err.code || err.name); process.exitCode = 1; });
