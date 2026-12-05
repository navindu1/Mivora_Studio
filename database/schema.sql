-- Mivora Studio PostgreSQL Schema (Compatible with Supabase, Cloud SQL, PostgreSQL 15+, and PGlite)

-- 1. Users (Admin & Staff)
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Shop Settings (Single row id=1)
CREATE TABLE IF NOT EXISTS shop_settings (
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
);

INSERT INTO shop_settings (id, name, note, currency)
VALUES (1, 'Mivora', 'Thank you for choosing Mivora. Wear your aura.', 'LKR')
ON CONFLICT (id) DO NOTHING;

-- 3. Products
CREATE TABLE IF NOT EXISTS products (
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
);

-- 4. Product Variants (Color + Size Stock Matrix)
CREATE TABLE IF NOT EXISTS product_variants (
  id SERIAL PRIMARY KEY,
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  color VARCHAR(60) NOT NULL,
  size VARCHAR(20) NOT NULL,
  qty INT NOT NULL DEFAULT 0,
  UNIQUE (product_id, color, size)
);

-- 5. Orders
CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  order_code VARCHAR(30) NOT NULL UNIQUE,
  cust_name VARCHAR(120) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  wa VARCHAR(40) DEFAULT '',
  addr TEXT DEFAULT '',
  channel VARCHAR(40) NOT NULL DEFAULT 'WhatsApp',
  pay_method VARCHAR(40) NOT NULL DEFAULT 'COD',
  status INT NOT NULL DEFAULT 0 CHECK (status >= 0 AND status <= 6),
  order_date DATE NOT NULL,
  courier VARCHAR(60) DEFAULT 'Pronto',
  tracking_no VARCHAR(80) DEFAULT '',
  ship_fee NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount NUMERIC(12,2) NOT NULL DEFAULT 0,
  cod_settled BOOLEAN NOT NULL DEFAULT FALSE,
  restocked BOOLEAN NOT NULL DEFAULT FALSE,
  created_by INT DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Order Items
CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INT DEFAULT NULL,
  product_name VARCHAR(150) NOT NULL,
  color VARCHAR(60) NOT NULL,
  size VARCHAR(20) NOT NULL,
  qty INT NOT NULL DEFAULT 1,
  unit_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0
);

-- 7. Expenses
CREATE TABLE IF NOT EXISTS expenses (
  id SERIAL PRIMARY KEY,
  exp_date DATE NOT NULL,
  category VARCHAR(80) NOT NULL,
  description VARCHAR(255) DEFAULT '',
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_by INT DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Stock Movement Logs
CREATE TABLE IF NOT EXISTS stock_logs (
  id SERIAL PRIMARY KEY,
  log_date DATE NOT NULL,
  product_name VARCHAR(150) NOT NULL,
  variant_label VARCHAR(80) NOT NULL,
  qty_change INT NOT NULL,
  note VARCHAR(255) DEFAULT '',
  created_by INT DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Suppliers
CREATE TABLE IF NOT EXISTS suppliers (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  type VARCHAR(80) DEFAULT 'Wholesaler',
  phone VARCHAR(40) DEFAULT '',
  city VARCHAR(80) DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Purchase / Production Batches
CREATE TABLE IF NOT EXISTS purchase_batches (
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
);

-- 11. Planner Events
CREATE TABLE IF NOT EXISTS planner_events (
  id SERIAL PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  event_type VARCHAR(40) NOT NULL DEFAULT 'Drop',
  event_date DATE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. Customer Notes
CREATE TABLE IF NOT EXISTS customer_notes (
  phone VARCHAR(40) PRIMARY KEY,
  note TEXT DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. Link Hub (public /links page, managed from Settings → Link Hub)
CREATE TABLE IF NOT EXISTS hub_settings (
  id INT PRIMARY KEY DEFAULT 1,
  title VARCHAR(120) NOT NULL DEFAULT 'Mivora Studio',
  tagline VARCHAR(160) DEFAULT 'Wear Your Aura',
  bio VARCHAR(400) DEFAULT '',
  logo_url TEXT DEFAULT NULL,
  footer VARCHAR(160) DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hub_links (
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
);
