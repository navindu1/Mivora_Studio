CREATE DATABASE IF NOT EXISTS mivora_studio
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE mivora_studio;

-- 1. Users (Admin & Staff)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'staff') NOT NULL DEFAULT 'staff',
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Shop Settings (Single row id=1)
CREATE TABLE IF NOT EXISTS shop_settings (
  id INT PRIMARY KEY DEFAULT 1,
  name VARCHAR(120) NOT NULL DEFAULT 'Mivora',
  phone VARCHAR(40) DEFAULT '',
  addr VARCHAR(255) DEFAULT '',
  bank VARCHAR(255) DEFAULT '',
  note VARCHAR(255) DEFAULT 'Thank you for choosing Mivora. Wear your aura.',
  currency VARCHAR(10) NOT NULL DEFAULT 'Rs.'
);

INSERT IGNORE INTO shop_settings (id, name, note, currency)
VALUES (1, 'Mivora', 'Thank you for choosing Mivora. Wear your aura.', 'Rs.');

-- 3. Products
CREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  cat VARCHAR(80) NOT NULL DEFAULT 'General',
  sku VARCHAR(60) NOT NULL UNIQUE,
  cost DECIMAL(12,2) NOT NULL DEFAULT 0,
  price DECIMAL(12,2) NOT NULL DEFAULT 0,
  thr INT NOT NULL DEFAULT 10,
  colors_json JSON NOT NULL,
  image_url VARCHAR(255) DEFAULT NULL,
  archived TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Product Variants (Color + Size Stock Matrix)
CREATE TABLE IF NOT EXISTS product_variants (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  color VARCHAR(60) NOT NULL,
  size VARCHAR(20) NOT NULL,
  qty INT NOT NULL DEFAULT 0,
  UNIQUE KEY uq_variant (product_id, color, size),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- 5. Orders
CREATE TABLE IF NOT EXISTS orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_code VARCHAR(30) NOT NULL UNIQUE,
  cust_name VARCHAR(120) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  wa VARCHAR(40) DEFAULT '',
  addr TEXT,
  channel VARCHAR(40) NOT NULL DEFAULT 'WhatsApp',
  pay_method VARCHAR(40) NOT NULL DEFAULT 'COD',
  status TINYINT NOT NULL DEFAULT 0,
  order_date DATE NOT NULL,
  courier VARCHAR(60) DEFAULT 'Pronto',
  tracking_no VARCHAR(80) DEFAULT '',
  ship_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
  discount DECIMAL(12,2) NOT NULL DEFAULT 0,
  cod_settled TINYINT(1) NOT NULL DEFAULT 0,
  restocked TINYINT(1) NOT NULL DEFAULT 0,
  created_by INT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Order Items
CREATE TABLE IF NOT EXISTS order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT DEFAULT NULL,
  product_name VARCHAR(150) NOT NULL,
  color VARCHAR(60) NOT NULL,
  size VARCHAR(20) NOT NULL,
  qty INT NOT NULL DEFAULT 1,
  unit_price DECIMAL(12,2) NOT NULL DEFAULT 0,
  unit_cost DECIMAL(12,2) NOT NULL DEFAULT 0,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- 7. Expenses
CREATE TABLE IF NOT EXISTS expenses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  exp_date DATE NOT NULL,
  category VARCHAR(80) NOT NULL,
  description VARCHAR(255) DEFAULT '',
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  created_by INT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 8. Stock Movement Logs
CREATE TABLE IF NOT EXISTS stock_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  log_date DATE NOT NULL,
  product_name VARCHAR(150) NOT NULL,
  variant_label VARCHAR(80) NOT NULL,
  qty_change INT NOT NULL,
  note VARCHAR(255) DEFAULT '',
  created_by INT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 9. Suppliers
CREATE TABLE IF NOT EXISTS suppliers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  type VARCHAR(80) DEFAULT 'Wholesaler',
  phone VARCHAR(40) DEFAULT '',
  city VARCHAR(80) DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 10. Purchase / Production Batches
CREATE TABLE IF NOT EXISTS purchase_batches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  batch_code VARCHAR(30) NOT NULL UNIQUE,
  supplier_id INT NOT NULL,
  items_summary VARCHAR(255) NOT NULL,
  product_id INT DEFAULT NULL,
  color VARCHAR(60) DEFAULT NULL,
  size_qty_json JSON DEFAULT NULL,
  cost DECIMAL(12,2) NOT NULL DEFAULT 0,
  advance DECIMAL(12,2) NOT NULL DEFAULT 0,
  eta DATE NOT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Ordered',
  received TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE RESTRICT
);

-- 11. Planner Events
CREATE TABLE IF NOT EXISTS planner_events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  event_type VARCHAR(40) NOT NULL DEFAULT 'Drop',
  event_date DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 12. Customer Notes
CREATE TABLE IF NOT EXISTS customer_notes (
  phone VARCHAR(40) PRIMARY KEY,
  note TEXT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);