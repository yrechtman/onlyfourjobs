// Existing quiz database only. Run from the root with the owner's direct URL:
// node --env-file-if-exists=.env.local stats/init-profile.cjs
const fs = require("node:fs");
const { Client } = require("pg");

// A single, parameter-free Postgres query applies the quota and grant atomically.
// The existing app login must already have USAGE on the quiz schema.
const installProfile = fs.readFileSync(__dirname + "/profile-limit.sql", "utf8") + `
REVOKE ALL ON TABLE quiz.profile_budget FROM quiz_writer;
GRANT EXECUTE ON FUNCTION quiz.reserve_profile_read(text) TO quiz_writer;
DO $$
BEGIN
  IF NOT has_schema_privilege('quiz_writer', 'quiz', 'USAGE')
     OR has_table_privilege('quiz_writer', 'quiz.profile_budget',
        'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER') THEN
    RAISE EXCEPTION 'Check the existing quiz_writer privileges' USING ERRCODE = '42501';
  END IF;
END;
$$;`;

async function main() {
  const connectionString = process.env.DATABASE_URL_UNPOOLED;
  if (!connectionString) throw Error("Missing DATABASE_URL_UNPOOLED");
  const client = new Client({ connectionString, connectionTimeoutMillis: 10000 });
  await client.connect();
  try {
    await client.query(installProfile);
    console.log("Profile quota and quiz_writer execute grant ready");
  } finally {
    await client.end();
  }
}
if (require.main === module) main().catch((e) => {
  console.error("Profile setup failed", e.code || "Check DATABASE_URL_UNPOOLED");
  process.exitCode = 1;
});
module.exports = { installProfile };
