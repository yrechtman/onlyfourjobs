const { Pool } = require("pg");
const { attachDatabasePool } = require("@vercel/functions");
let pool;
function database() {
  if (!process.env.DATABASE_URL) throw new Error("Storage disabled");
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 6000,
      statement_timeout: 5000,
    });
    pool.on("error", () => console.warn("quiz_pool_error"));
    attachDatabasePool(pool);
  }
  return pool;
}
module.exports = database;
