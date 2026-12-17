// Private, on-demand report. No read path exists in the deployed app.
const fs = require("node:fs");
const path = require("node:path");
const { Client } = require("pg");
const { playerEvidence } = require("../prototype/evidence.js");
const game = require("../prototype/game.js");
const range = "started_at >= coalesce($1::timestamptz,'-infinity') AND started_at < coalesce($2::timestamptz,now())";
const overview = `
SELECT to_char(started_at AT TIME ZONE 'America/New_York','YYYY-MM-DD') AS day,
  p.channel, r.verdict, CASE WHEN NOT p.checking THEN p.shown END AS job,
  r.field, p.entered, p.used, p.caption, p.github_state, p.x_state,
  count(*)::int AS plays, count(*) FILTER (WHERE depth>0)::int AS starts,
  count(*) FILTER (WHERE revealed)::int AS seen,
  count(*) FILTER (WHERE coalesce(p.saved,r.saved)>0)::int AS saves,
  count(*) FILTER (WHERE coalesce(p.shared,r.shared)>0)::int AS shares,
  count(*) FILTER (WHERE (coalesce(p.shared,r.shared)|coalesce(p.saved,r.saved))>0)::int AS exports,
  count(*) FILTER (WHERE p.clicks&1>0)::int AS agent,
  count(*) FILTER (WHERE p.clicks&2>0)::int AS prompt,
  count(*) FILTER (WHERE p.clicks&4>0)::int AS copies,
  count(*) FILTER (WHERE p.clicks&8>0)::int AS follows,
  count(*) FILTER (WHERE p.clicks&16>0)::int AS subscribes,
  count(*) FILTER (WHERE p.clicks&32>0)::int AS posts
FROM quiz.runs r LEFT JOIN quiz.run_profiles p USING(id)
WHERE ${range}
GROUP BY 1,2,3,4,5,6,7,8,9,10 ORDER BY 1 DESC`;
const players = `
WITH referrals AS (
  SELECT parent, count(*)::int AS visits, count(*) FILTER (WHERE depth>0)::int AS starts,
    count(*) FILTER (WHERE revealed)::int AS results
  FROM quiz.run_profiles JOIN quiz.runs USING(id)
  WHERE parent IS NOT NULL AND ${range} GROUP BY parent
)
SELECT started_at, p.github_handle AS github, p.x_handle AS x, p.github_state, p.x_state,
  r.verdict, p.shown AS job, p.checking, r.field, p.caption, p.poster, p.used, p.channel, p.clicks,
  p.saved, p.shared, r.depth, r.version,
  CASE WHEN p.caption='quiz' AND r.version IN (6,7) THEN r.answers END AS choices,
  coalesce(f.visits,0) AS visits, coalesce(f.starts,0) AS starts, coalesce(f.results,0) AS results
FROM quiz.runs r JOIN quiz.run_profiles p USING(id)
LEFT JOIN referrals f ON f.parent=p.invite
WHERE ${range} AND (p.x_handle IS NOT NULL OR p.github_handle IS NOT NULL)
ORDER BY started_at DESC`;
const agents = `SELECT via,agent,job,count(*)::int AS submissions,
  count(*) FILTER (WHERE personal)::int AS personal
  FROM quiz.agent_results WHERE ${range.replaceAll("started_at","submitted_at")}
  GROUP BY 1,2,3 ORDER BY 4 DESC`;
const cards = `SELECT n, count(*) FILTER (WHERE p.saved & (1<<n)>0)::int AS saves,
  count(*) FILTER (WHERE p.shared & (1<<n)>0)::int AS shares
  FROM quiz.run_profiles p JOIN quiz.runs r USING(id) CROSS JOIN generate_series(0,9) AS n
  WHERE r.revealed AND ${range} GROUP BY n ORDER BY n`;
async function collect(db, from = null, to = null) {
  const out = { time: new Date(), from, to };
  await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  try {
    for (const [key, sql] of Object.entries({ overview, players, agents, cards }))
      out[key] = (await db.query(sql, [from,to])).rows;
    await db.query("COMMIT");
  } catch (e) { await db.query("ROLLBACK"); throw e; }
  // Reconstruct only fixed public captions. Never embed raw answers in the export.
  for (const p of out.players) {
    if (p.choices && p.job)
      p.line = playerEvidence(game, p.choices, { id: p.job }).portrait?.join(" ");
    delete p.choices;
  }
  return out;
}
function render(data) {
  return fs.readFileSync(__dirname + "/roundup.html","utf8")
    .replace("REPORT_DATA", () => JSON.stringify(data).replaceAll("<","\\u003c"));
}
async function main() {
  const [from,to] = process.argv.slice(2);
  if ([from,to].some(v=>v && !/^\d{4}-\d\d-\d\d$/.test(v)) || (to && from >= to))
    throw Error("Use ISO dates in ascending order");
  const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!connectionString) throw Error("Missing database connection");
  const db = new Client({ connectionString, connectionTimeoutMillis:10000, statement_timeout:30000 });
  await db.connect();
  try {
    await db.query("SET TIME ZONE 'America/New_York'");
    const data = await collect(db, from, to);
    const dir = path.resolve("outputs");
    fs.mkdirSync(dir,{recursive:true});
    const file = path.join(dir, "Only-Four-Jobs-Roundup.html");
    const tmp = file+"."+process.pid;
    fs.writeFileSync(tmp,render(data),{mode:0o600,flag:"wx"});
    fs.renameSync(tmp,file);
    console.log("Private roundup saved to",file);
  } finally { await db.end(); }
}
if (require.main === module) main().catch(e => {
  console.error("Could not build private roundup", e.code || "Check dates and connection");
  process.exitCode = 1;
});
module.exports = { collect, render };
