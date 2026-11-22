const test = require("node:test");
const assert = require("node:assert/strict");

process.env.PGLITE_MEMORY = "1";
process.env.SKIP_DEMO_SEED = "1";
delete process.env.DATABASE_URL;

const { pool, ensureDefaultAdmin, hasAnyUsers, isEmbeddedDb } = require("./db");

test("embedded PGlite initializes all 12 tables and respects empty users by default", async () => {
  assert.equal(isEmbeddedDb, true);
  await ensureDefaultAdmin();
  assert.equal(await hasAnyUsers(), false);

  const { rows } = await pool.query(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`
  );
  const names = rows.map((r) => r.table_name);
  for (const expected of [
    "users",
    "shop_settings",
    "products",
    "product_variants",
    "orders",
    "order_items",
    "expenses",
    "stock_logs",
    "suppliers",
    "purchase_batches",
    "planner_events",
    "customer_notes",
  ]) {
    assert.ok(names.includes(expected), `Expected table ${expected} to exist`);
  }
});

test("DATE columns return YYYY-MM-DD strings and nextval sequences generate unique IDs", async () => {
  await ensureDefaultAdmin();
  await pool.query(
    "INSERT INTO planner_events (title, event_type, event_date) VALUES ($1, $2, $3)",
    ["Spring Capsule Drop", "Drop", "2026-11-25"]
  );
  const { rows } = await pool.query("SELECT event_date FROM planner_events WHERE title = $1", ["Spring Capsule Drop"]);
  assert.equal(rows[0].event_date, "2026-11-25");

  const s1 = await pool.query("SELECT nextval(pg_get_serial_sequence('orders', 'id'))::int AS id");
  const s2 = await pool.query("SELECT nextval(pg_get_serial_sequence('orders', 'id'))::int AS id");
  assert.equal(s2.rows[0].id, s1.rows[0].id + 1);
});

test("pool.connect() supports transactional COMMIT and ROLLBACK", async () => {
  await ensureDefaultAdmin();

  const c1 = await pool.connect();
  try {
    await c1.query("BEGIN");
    await c1.query("INSERT INTO suppliers (name, type, phone, city) VALUES ($1, $2, $3, $4)", [
      "Rollback Supplier",
      "Mill",
      "0770000000",
      "Colombo",
    ]);
    await c1.query("ROLLBACK");
  } finally {
    c1.release();
  }

  const afterRollback = await pool.query("SELECT COUNT(*)::int AS cnt FROM suppliers WHERE name = $1", ["Rollback Supplier"]);
  assert.equal(afterRollback.rows[0].cnt, 0);

  const c2 = await pool.connect();
  try {
    await c2.query("BEGIN");
    await c2.query("INSERT INTO suppliers (name, type, phone, city) VALUES ($1, $2, $3, $4)", [
      "Committed Supplier",
      "Mill",
      "0771111111",
      "Kandy",
    ]);
    await c2.query("COMMIT");
  } finally {
    c2.release();
  }

  const afterCommit = await pool.query("SELECT COUNT(*)::int AS cnt FROM suppliers WHERE name = $1", ["Committed Supplier"]);
  assert.equal(afterCommit.rows[0].cnt, 1);
});
