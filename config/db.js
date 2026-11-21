const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");

const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASS || "",
};

const DB_NAME = process.env.DB_NAME || "mivora_studio";

const pool = mysql.createPool({
  ...dbConfig,
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
});

async function initDatabase() {
  const schemaPath = path.join(__dirname, "..", "database", "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf8");
  const conn = await mysql.createConnection({
    ...dbConfig,
    multipleStatements: true,
  });
  await conn.query(sql);
  await conn.end();
}

// Safely add structured bank columns if upgrading an existing database
async function ensureMigrations() {
  const colsToAdd = [
    ["bank_name", "VARCHAR(120) DEFAULT ''"],
    ["bank_branch", "VARCHAR(120) DEFAULT ''"],
    ["bank_acc_name", "VARCHAR(150) DEFAULT ''"],
    ["bank_acc_no", "VARCHAR(80) DEFAULT ''"],
  ];

  const [existing] = await pool.query(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'shop_settings'",
    [DB_NAME]
  );
  const have = new Set(existing.map((r) => r.COLUMN_NAME));

  for (const [col, def] of colsToAdd) {
    if (!have.has(col)) {
      await pool.query(`ALTER TABLE shop_settings ADD COLUMN ${col} ${def}`);
    }
  }
}

async function ensureDefaultAdmin() {
  await initDatabase();
  await ensureMigrations();

  const [rows] = await pool.query("SELECT COUNT(*) AS cnt FROM users");
  if (rows[0].cnt === 0) {
    const hash = await bcrypt.hash("admin123", 10);
    await pool.query(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')",
      ["Mivora Admin", "admin@mivora.lk", hash]
    );
    console.log("Default Admin created -> Email: admin@mivora.lk | Pass: admin123");
  }
}

module.exports = { pool, ensureDefaultAdmin };