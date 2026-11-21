const { Pool, types } = require("pg");
const bcrypt = require("bcryptjs");

// Keep DATE columns as 'YYYY-MM-DD' strings (matches frontend expectations)
types.setTypeParser(1082, (val) => val);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 5,
});

let initPromise = null;

async function ensureDefaultAdmin() {
  if (!initPromise) {
    initPromise = (async () => {
      const { rows } = await pool.query("SELECT COUNT(*)::int AS cnt FROM users");
      if (rows[0].cnt === 0) {
        const hash = await bcrypt.hash("admin123", 10);
        await pool.query(
          "INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'admin')",
          ["Mivora Admin", "admin@mivora.lk", hash]
        );
        console.log("Default Admin created -> Email: admin@mivora.lk | Pass: admin123");
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

module.exports = { pool, ensureDefaultAdmin };