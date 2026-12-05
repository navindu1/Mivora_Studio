const fs = require("fs");
const path = require("path");
const { Pool, types } = require("pg");
const bcrypt = require("bcryptjs");

// Keep DATE columns as 'YYYY-MM-DD' strings (matches frontend expectations)
types.setTypeParser(1082, (val) => val);

const DATE_PARSER = { 1082: (val) => val };
const HAS_EXTERNAL_DB = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());

let pgPool = null;
let pglitePromise = null;
let txChain = Promise.resolve();

function getExternalPool() {
  if (!pgPool) {
    const connStr = process.env.DATABASE_URL.trim();
    const isLocal = /localhost|127\.0\.0\.1/i.test(connStr) || /sslmode=disable/i.test(connStr);
    pgPool = new Pool({
      connectionString: connStr,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return pgPool;
}

async function getPGlite() {
  if (!pglitePromise) {
    pglitePromise = (async () => {
      const { PGlite } = await import("@electric-sql/pglite");
      if (process.env.PGLITE_MEMORY === "1") {
        return new PGlite({ parsers: DATE_PARSER });
      }
      const dataDir = path.resolve(process.env.DATA_DIR || path.join(__dirname, "..", "data"), "pgdata");
      fs.mkdirSync(dataDir, { recursive: true });
      return new PGlite(dataDir, { parsers: DATE_PARSER });
    })().catch((err) => {
      pglitePromise = null;
      throw err;
    });
  }
  return pglitePromise;
}

function withEmbeddedLock(fn) {
  const run = txChain.then(fn, fn);
  txChain = run.catch(() => {});
  return run;
}

const pool = {
  async query(text, params = []) {
    if (HAS_EXTERNAL_DB) {
      return getExternalPool().query(text, params);
    }
    return withEmbeddedLock(async () => {
      const db = await getPGlite();
      return db.query(text, params, { parsers: DATE_PARSER });
    });
  },

  async connect() {
    if (HAS_EXTERNAL_DB) {
      return getExternalPool().connect();
    }

    // Acquire exclusive lock for the duration of this client checkout so BEGIN/COMMIT never interleave
    let releaseLock;
    const prev = txChain;
    txChain = new Promise((resolve) => {
      releaseLock = resolve;
    });
    await prev;

    const db = await getPGlite();
    let released = false;
    return {
      async query(text, params = []) {
        return db.query(text, params, { parsers: DATE_PARSER });
      },
      release() {
        if (!released) {
          released = true;
          releaseLock();
        }
      },
    };
  },
};

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'staff',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS shop_settings (
    id INT PRIMARY KEY DEFAULT 1,
    name VARCHAR(120) NOT NULL DEFAULT 'Mivora',
    phone VARCHAR(40) DEFAULT '',
    addr VARCHAR(255) DEFAULT '',
    bank VARCHAR(255) DEFAULT '',
    bank_name VARCHAR(120) DEFAULT '',
    bank_branch VARCHAR(120) DEFAULT '',
    bank_acc_name VARCHAR(150) DEFAULT '',
    bank_acc_no VARCHAR(80) DEFAULT '',
    note VARCHAR(255) DEFAULT 'Thank you for choosing Mivora. Wear your aura.',
    currency VARCHAR(10) NOT NULL DEFAULT 'LKR'
  )`,
  `ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS bank_name VARCHAR(120) DEFAULT ''`,
  `ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS bank_branch VARCHAR(120) DEFAULT ''`,
  `ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS bank_acc_name VARCHAR(150) DEFAULT ''`,
  `ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS bank_acc_no VARCHAR(80) DEFAULT ''`,
  `INSERT INTO shop_settings (id, name, phone, addr, bank_name, bank_branch, bank_acc_name, bank_acc_no, note, currency)
   VALUES (1, 'Mivora', '077 482 9104', 'No. 42, Flower Road, Colombo 07', 'Commercial Bank', 'Colombo 07', 'Mivora Studio (Pvt) Ltd', '8004519203', 'Thank you for choosing Mivora. Wear your aura.', 'LKR')
   ON CONFLICT (id) DO NOTHING`,
  `CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    cat VARCHAR(80) NOT NULL DEFAULT 'General',
    sku VARCHAR(60) NOT NULL UNIQUE,
    fabric VARCHAR(120) DEFAULT '',
    description TEXT DEFAULT '',
    cost NUMERIC(12,2) NOT NULL DEFAULT 0,
    price NUMERIC(12,2) NOT NULL DEFAULT 0,
    thr INT NOT NULL DEFAULT 10,
    colors_json JSONB NOT NULL DEFAULT '["Black"]'::jsonb,
    sizes_json JSONB NOT NULL DEFAULT '["XS","S","M","L","XL","XXL"]'::jsonb,
    image_url TEXT DEFAULT NULL,
    color_images_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS fabric VARCHAR(120) DEFAULT ''`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS description TEXT DEFAULT ''`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS sizes_json JSONB NOT NULL DEFAULT '["XS","S","M","L","XL","XXL"]'::jsonb`,
  `ALTER TABLE products ADD COLUMN IF NOT EXISTS color_images_json JSONB NOT NULL DEFAULT '{}'::jsonb`,
  `CREATE TABLE IF NOT EXISTS product_variants (
    id SERIAL PRIMARY KEY,
    product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    color VARCHAR(60) NOT NULL,
    size VARCHAR(20) NOT NULL,
    qty INT NOT NULL DEFAULT 0,
    UNIQUE (product_id, color, size)
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    order_code VARCHAR(30) NOT NULL UNIQUE,
    cust_name VARCHAR(120) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    wa VARCHAR(40) DEFAULT '',
    addr TEXT DEFAULT '',
    channel VARCHAR(40) NOT NULL DEFAULT 'WhatsApp',
    pay_method VARCHAR(40) NOT NULL DEFAULT 'COD',
    status INT NOT NULL DEFAULT 0,
    order_date DATE NOT NULL,
    courier VARCHAR(60) DEFAULT 'Pronto',
    tracking_no VARCHAR(80) DEFAULT '',
    ship_fee NUMERIC(12,2) NOT NULL DEFAULT 0,
    discount NUMERIC(12,2) NOT NULL DEFAULT 0,
    cod_settled BOOLEAN NOT NULL DEFAULT FALSE,
    restocked BOOLEAN NOT NULL DEFAULT FALSE,
    created_by INT DEFAULT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INT DEFAULT NULL,
    product_name VARCHAR(150) NOT NULL,
    color VARCHAR(60) NOT NULL,
    size VARCHAR(20) NOT NULL,
    qty INT NOT NULL DEFAULT 1,
    unit_price NUMERIC(12,2) NOT NULL DEFAULT 0,
    unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS expenses (
    id SERIAL PRIMARY KEY,
    exp_date DATE NOT NULL,
    category VARCHAR(80) NOT NULL,
    description VARCHAR(255) DEFAULT '',
    amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    created_by INT DEFAULT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS stock_logs (
    id SERIAL PRIMARY KEY,
    log_date DATE NOT NULL,
    product_name VARCHAR(150) NOT NULL,
    variant_label VARCHAR(80) NOT NULL,
    qty_change INT NOT NULL,
    note VARCHAR(255) DEFAULT '',
    created_by INT DEFAULT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS suppliers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    type VARCHAR(80) DEFAULT 'Wholesaler',
    phone VARCHAR(40) DEFAULT '',
    city VARCHAR(80) DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS purchase_batches (
    id SERIAL PRIMARY KEY,
    batch_code VARCHAR(30) NOT NULL UNIQUE,
    supplier_id INT NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
    items_summary VARCHAR(255) NOT NULL,
    product_id INT DEFAULT NULL,
    color VARCHAR(60) DEFAULT NULL,
    size_qty_json JSONB DEFAULT NULL,
    cost NUMERIC(12,2) NOT NULL DEFAULT 0,
    advance NUMERIC(12,2) NOT NULL DEFAULT 0,
    eta DATE NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'Ordered',
    received BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS planner_events (
    id SERIAL PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    event_type VARCHAR(40) NOT NULL DEFAULT 'Drop',
    event_date DATE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS customer_notes (
    phone VARCHAR(40) PRIMARY KEY,
    note TEXT DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS hub_settings (
    id INT PRIMARY KEY DEFAULT 1,
    title VARCHAR(120) NOT NULL DEFAULT 'Mivora Studio',
    tagline VARCHAR(160) DEFAULT 'Wear Your Aura',
    bio VARCHAR(400) DEFAULT '',
    logo_url TEXT DEFAULT NULL,
    footer VARCHAR(160) DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS hub_links (
    id SERIAL PRIMARY KEY,
    label VARCHAR(120) NOT NULL,
    sub VARCHAR(160) DEFAULT '',
    url TEXT NOT NULL,
    icon VARCHAR(30) NOT NULL DEFAULT 'link',
    icon_url TEXT DEFAULT NULL,
    featured BOOLEAN NOT NULL DEFAULT FALSE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`,
];

function colomboDateOffset(daysOffset = 0) {
  const d = new Date(Date.now() + daysOffset * 86400000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

async function seedEmbeddedSampleData() {
  if (HAS_EXTERNAL_DB || process.env.SKIP_DEMO_SEED === "1") return;

  const { rows: pCnt } = await pool.query("SELECT COUNT(*)::int AS cnt FROM products");
  const { rows: oCnt } = await pool.query("SELECT COUNT(*)::int AS cnt FROM orders");
  if (pCnt[0].cnt > 0 || oCnt[0].cnt > 0) return;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Seed Products
    const sampleProducts = [
      {
        name: "Sienna Linen Wrap Midi Dress",
        cat: "Dresses",
        sku: "MV-SIE101",
        fabric: "100% Pure Linen",
        desc: "Relaxed atelier silhouette with concealed side zip.",
        cost: 3400,
        price: 7850,
        thr: 10,
        cols: ["Burgundy", "Ivory", "Black"],
        sizes: ["XS", "S", "M", "L", "XL"],
        qtys: { Burgundy: [2, 5, 6, 4, 2], Ivory: [1, 4, 5, 3, 1], Black: [2, 6, 7, 5, 2] },
      },
      {
        name: "Aurelia Satin Drape Blouse",
        cat: "Tops",
        sku: "MV-AUR102",
        fabric: "Heavyweight Silk Satin",
        desc: "Soft cowl neckline, gentle drape finish.",
        cost: 2100,
        price: 4950,
        thr: 8,
        cols: ["Champagne", "Wine", "Black"],
        sizes: ["S", "M", "L", "XL"],
        qtys: { Champagne: [4, 5, 3, 1], Wine: [3, 4, 2, 0], Black: [5, 6, 4, 2] },
      },
      {
        name: "Kandy Tailored Wide-Leg Trouser",
        cat: "Pants",
        sku: "MV-KAN103",
        fabric: "Japanese Crepe",
        desc: "High-waisted double pleat tailored trouser.",
        cost: 2800,
        price: 6400,
        thr: 12,
        cols: ["Mocha", "Black", "Cream"],
        sizes: ["XS", "S", "M", "L"],
        qtys: { Mocha: [1, 2, 1, 1], Black: [1, 1, 2, 0], Cream: [0, 1, 1, 0] },
      },
      {
        name: "Velvet Noir Co-ord Set",
        cat: "Co-ord Sets",
        sku: "MV-VEL104",
        fabric: "Cotton Linen Blend",
        desc: "Two-piece resort co-ord set with tortoiseshell buttons.",
        cost: 3900,
        price: 8900,
        thr: 8,
        cols: ["Olive", "Black"],
        sizes: ["S", "M", "L"],
        qtys: { Olive: [0, 0, 0], Black: [0, 0, 0] },
      },
    ];

    const prodIds = [];
    for (const p of sampleProducts) {
      const ins = await client.query(
        `INSERT INTO products (name, cat, sku, fabric, description, cost, price, thr, colors_json, sizes_json)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb) RETURNING id`,
        [p.name, p.cat, p.sku, p.fabric, p.desc, p.cost, p.price, p.thr, JSON.stringify(p.cols), JSON.stringify(p.sizes)]
      );
      const pid = ins.rows[0].id;
      prodIds.push(pid);
      for (const c of p.cols) {
        for (let i = 0; i < p.sizes.length; i++) {
          await client.query(
            "INSERT INTO product_variants (product_id, color, size, qty) VALUES ($1, $2, $3, $4)",
            [pid, c, p.sizes[i], p.qtys[c][i] || 0]
          );
        }
      }
    }

    // Seed Suppliers & Batch
    const sup1 = await client.query(
      "INSERT INTO suppliers (name, type, phone, city) VALUES ($1, $2, $3, $4) RETURNING id",
      ["Ceylon Loom Textiles", "Fabric Mill", "011 268 4410", "Colombo"]
    );
    await client.query(
      "INSERT INTO suppliers (name, type, phone, city) VALUES ($1, $2, $3, $4)",
      ["Aura Stitch Atelier", "Garment Factory", "077 912 3308", "Maharagama"]
    );
    await client.query(
      `INSERT INTO purchase_batches (batch_code, supplier_id, items_summary, product_id, color, size_qty_json, cost, advance, eta, status)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, 'In Production')`,
      ["B-201", sup1.rows[0].id, "Velvet Noir Co-ord Set (Olive) ×24", prodIds[3], "Olive", JSON.stringify({ S: 8, M: 10, L: 6 }), 93600, 45000, colomboDateOffset(4)]
    );

    // Seed Orders across statuses
    const sampleOrders = [
      { code: "MV-1001", cust: "Nethmi Perera", phone: "0771234567", addr: "Colombo 07, Barnes Place", ch: "Instagram", pay: "COD", st: 4, day: -4, courier: "Domex", trk: "DMX884120", ship: 350, disc: 0, set: true, items: [[prodIds[0], "Sienna Linen Wrap Midi Dress", "Burgundy", "M", 1, 7850, 3400]] },
      { code: "MV-1002", cust: "Kavindi Silva", phone: "0714567890", addr: "Kandy, Peradeniya Road", ch: "WhatsApp", pay: "COD", st: 4, day: -2, courier: "Pronto", trk: "TRK481022", ship: 400, disc: 250, set: false, items: [[prodIds[1], "Aurelia Satin Drape Blouse", "Champagne", "S", 2, 4950, 2100]] },
      { code: "MV-1003", cust: "Dilini Jayawardena", phone: "0768891234", addr: "Galle, Fort Main Street", ch: "TikTok", pay: "Bank Transfer", st: 3, day: -1, courier: "Koombiyo", trk: "KMB901442", ship: 400, disc: 0, set: false, items: [[prodIds[0], "Sienna Linen Wrap Midi Dress", "Ivory", "S", 1, 7850, 3400], [prodIds[2], "Kandy Tailored Wide-Leg Trouser", "Mocha", "S", 1, 6400, 2800]] },
      { code: "MV-1004", cust: "Nethmi Perera", phone: "0771234567", addr: "Colombo 07, Barnes Place", ch: "Instagram", pay: "Card/BNPL", st: 2, day: 0, courier: "Pronto", trk: "TRK489215", ship: 350, disc: 0, set: false, items: [[prodIds[1], "Aurelia Satin Drape Blouse", "Wine", "M", 1, 4950, 2100]] },
      { code: "MV-1005", cust: "Shehani Fernando", phone: "0752348901", addr: "Negombo, Lewis Place", ch: "WhatsApp", pay: "COD", st: 0, day: 0, courier: "Pronto", trk: "", ship: 350, disc: 0, set: false, items: [[prodIds[2], "Kandy Tailored Wide-Leg Trouser", "Black", "M", 1, 6400, 2800]] },
    ];

    for (const o of sampleOrders) {
      const oIns = await client.query(
        `INSERT INTO orders (order_code, cust_name, phone, wa, addr, channel, pay_method, status, order_date, courier, tracking_no, ship_fee, discount, cod_settled)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING id`,
        [o.code, o.cust, o.phone, o.phone, o.addr, o.ch, o.pay, o.st, colomboDateOffset(o.day), o.courier, o.trk, o.ship, o.disc, o.set]
      );
      for (const it of o.items) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, product_name, color, size, qty, unit_price, unit_cost)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [oIns.rows[0].id, it[0], it[1], it[2], it[3], it[4], it[5], it[6]]
        );
      }
    }

    // Seed Expenses
    await client.query(
      `INSERT INTO expenses (exp_date, category, description, amount) VALUES
       ($1, 'Social Media Ads', 'Instagram Reels Holiday Campaign', 8500),
       ($2, 'Packaging & Labels', 'Signature Tissue & Woven Labels', 4200),
       ($3, 'Courier Charges', 'Weekly Pronto Pickup Settlement', 2450)`,
      [colomboDateOffset(-3), colomboDateOffset(-1), colomboDateOffset(0)]
    );

    // Seed Stock Logs & Planner Events
    await client.query(
      `INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note) VALUES
       ($1, 'Sienna Linen Wrap Midi Dress', 'Burgundy / M', -1, 'Order MV-1001'),
       ($2, 'Aurelia Satin Drape Blouse', 'Wine / M', -1, 'Order MV-1004'),
       ($2, 'Kandy Tailored Wide-Leg Trouser', 'Black / M', -1, 'Order MV-1005')`,
      [colomboDateOffset(-4), colomboDateOffset(0)]
    );

    await client.query(
      `INSERT INTO planner_events (title, event_type, event_date) VALUES
       ('Festive Linen Capsule Drop', 'Drop', $1),
       ('Velvet Noir Restock Arrival', 'Restock', $2),
       ('Colombo Lookbook Photoshoot', 'Photoshoot', $3)`,
      [colomboDateOffset(1), colomboDateOffset(4), colomboDateOffset(6)]
    );

    await client.query("COMMIT");
    console.log("Mivora Studio: embedded PostgreSQL initialized with starter catalog & orders.");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

let initPromise = null;

async function ensureDefaultAdmin() {
  if (!initPromise) {
    initPromise = (async () => {
      for (const sql of SCHEMA_STATEMENTS) {
        await pool.query(sql);
      }

      const { rows } = await pool.query("SELECT COUNT(*)::int AS cnt FROM users");
      if (rows[0].cnt === 0 && process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim()) {
        const email = (process.env.ADMIN_EMAIL || "admin@mivora.lk").trim().toLowerCase();
        const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD.trim(), 10);
        await pool.query(
          "INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'admin')",
          ["Mivora Admin", email, hash]
        );
      }

      await seedEmbeddedSampleData();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

async function hasAnyUsers() {
  const { rows } = await pool.query("SELECT COUNT(*)::int AS cnt FROM users");
  return rows[0].cnt > 0;
}

module.exports = {
  pool,
  ensureDefaultAdmin,
  hasAnyUsers,
  isEmbeddedDb: !HAS_EXTERNAL_DB,
};