// One private, aggregate-only report. The hosted writer needs no read grants.
const { Client } = require("pg");
const fs = require("node:fs");
const { probe } = require("./smoke.cjs");
const { render } = require("./pulse-html.cjs");

const profileMetrics = {
  tracked: "p.id IS NOT NULL",
  entered: "p.entered > 0",
  github: "p.github_handle IS NOT NULL",
  x: "p.x_handle IS NOT NULL",
  both: "p.x_handle IS NOT NULL AND p.github_handle IS NOT NULL",
  used: "p.used > 0 AND NOT p.checking",
  settled: "p.shown IS NOT NULL AND NOT p.checking",
  changed: "p.shown <> r.verdict AND NOT p.checking",
  personal: "p.caption='profile' AND NOT p.checking",
  referrals: "p.parent IS NOT NULL AND r.depth>0",
  referred: "p.parent IS NOT NULL AND r.revealed",
  author: "(p.clicks & 8)>0",
  subscribe: "(p.clicks & 16)>0",
};
const hourly = `
SELECT floor(extract(epoch FROM (now()-started_at))/3600)::int AS age,
  count(*)::int AS plays,
  count(*) FILTER (WHERE depth > 0)::int AS starts,
  count(verdict)::int AS finishes,
  count(*) FILTER (WHERE revealed)::int AS seen,
  count(*) FILTER (WHERE r.saved > 0)::int AS saves,
  count(*) FILTER (WHERE r.shared > 0)::int AS shares,
  count(*) FILTER (WHERE replayed)::int AS replays,
  count(*) FILTER (WHERE fault)::int AS faults,
  count(*) FILTER (WHERE verdict = 'hot')::int AS hot,
  count(*) FILTER (WHERE verdict = 'slop')::int AS slop,
  count(*) FILTER (WHERE verdict = 'sre')::int AS sre,
  count(*) FILTER (WHERE verdict = 'adult')::int AS adult,
  count(*) FILTER (WHERE verdict = 'smooth')::int AS smooth,
  count(*) FILTER (WHERE depth > 0 AND started_at < now()-interval '10 minutes')::int AS mature,
  count(verdict) FILTER (WHERE started_at < now()-interval '10 minutes')::int AS completed,
  ${Object.entries(profileMetrics).map(([field, where]) =>
    "count(*) FILTER (WHERE " + where + ")::int AS " + field).join(",\n  ")},
  max(started_at) AS latest
FROM quiz.runs r LEFT JOIN quiz.run_profiles p ON p.id=r.id
WHERE started_at > now()-interval '168 hours' AND started_at <= now()
GROUP BY 1 ORDER BY 1`;

const budgets = `
SELECT 'Work' AS name, 30000 AS cap, coalesce((SELECT attempts FROM quiz.work_budget
  WHERE bucket='month' AND expires_at > now()),0) AS used
UNION ALL SELECT 'GitHub', 10000, coalesce((SELECT attempts FROM quiz.github_budget
  WHERE bucket='month' AND expires_at > now()),0)
UNION ALL SELECT 'Profile', 60000, coalesce((SELECT attempts FROM quiz.profile_budget
  WHERE bucket='month' AND expires_at > now()),0)
UNION ALL SELECT 'X pilot', 1000, attempts FROM quiz.x_pilot WHERE singleton`;

function summarize(rows) {
  const sum = (from, to) => {
    const part = rows.filter(row => row.age >= from && row.age < to);
    const fields = "plays starts finishes seen saves shares replays faults hot slop sre adult smooth mature completed";
    return Object.fromEntries([...fields.split(" "), ...Object.keys(profileMetrics)].map(k =>
      [k, part.reduce((n, row) => n + (row[k] || 0), 0)]));
  };
  return {
    latest: rows[0]?.latest ?? null,
    hour: sum(0, 1), day: sum(0, 24), previous: sum(24, 48), week: sum(0, 168),
    chart: Array.from({ length: 24 }, (_, i) => sum(23 - i, 24 - i).plays),
  };
}

function alerts({ usage, limits, checks }) {
  const issues = checks.filter(c => c.error).map(c => c.name + " · " + c.error);
  if (usage) {
    const { hour, day } = usage;
    if (hour.faults >= 3 && hour.faults / hour.plays >= 0.05)
      issues.push("Browser errors in at least 5% of plays this hour");
    if (hour.mature >= 15 && !hour.completed)
      issues.push("No finishes among 15+ starts aged 10–60 minutes");
    if (hour.plays >= 100 && hour.plays >= 3 * (day.plays - hour.plays) / 23)
      issues.push("Traffic spike · " + hour.plays + " plays this hour");
  }
  for (const { name, used, cap } of limits)
    if (used >= cap * 0.8) issues.push(name + (name === "X pilot" ? " lifetime limit " : " monthly limit ") + (used >= cap ? "reached" : "at least 80% used"));
  return issues;
}

async function collect() {
  const http = probe();
  const db = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 10000, statement_timeout: 10000,
  });
  const start = Date.now();
  let usage = null, limits = [], error = null;
  try {
    if (!process.env.DATABASE_URL) throw new Error();
    await db.connect();
    await db.query("BEGIN READ ONLY");
    usage = summarize((await db.query(hourly)).rows);
    limits = (await db.query(budgets)).rows;
    await db.query("COMMIT");
  } catch {
    error = usage ? "Limits unavailable" : "Report unavailable";
  } finally {
    await db.end();
  }
  const database = { name: "Database", ms: Date.now() - start, error };
  const checks = [...await http, database];
  const report = { time: new Date(), usage, limits, checks };
  return { ...report, alerts: alerts(report) };
}

if (require.main === module) {
  collect().then(report => {
    const file = process.argv[2] || "outputs/Only-Four-Jobs.html";
    fs.mkdirSync(require("node:path").dirname(file), { recursive: true });
    fs.writeFileSync(file + ".tmp", render(report), { mode: 0o600 });
    fs.renameSync(file + ".tmp", file);
    console.log(JSON.stringify(report));
    if (report.checks.some(c => c.error)) process.exitCode = 1;
  }).catch(() => {
    console.error("Could not refresh the production report");
    process.exitCode = 1;
  });
}
module.exports = { hourly, budgets, summarize, alerts };
