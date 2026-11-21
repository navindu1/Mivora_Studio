const express = require("express");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");
const router = express.Router();

const { pool } = require("../config/db");
const { signToken, requireApiAuth, requireAdmin } = require("../middleware/auth");
const { uploadProductImage } = require("../middleware/upload");

const SZ = ["XS", "S", "M", "L", "XL", "XXL"];

// Always use Sri Lanka (Asia/Colombo) date, never UTC
const todayISO = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

// Simple in-memory login brute-force protection (8 failed attempts / 15 min)
const loginAttempts = new Map();
const MAX_LOGIN_FAILS = 8;
const LOCK_WINDOW_MS = 15 * 60 * 1000;

function getRateLimitError(key) {
  const now = Date.now();
  const rec = loginAttempts.get(key);
  if (!rec) return null;
  if (now > rec.resetAt) {
    loginAttempts.delete(key);
    return null;
  }
  if (rec.count >= MAX_LOGIN_FAILS) {
    const mins = Math.max(1, Math.ceil((rec.resetAt - now) / 60000));
    return `Too many failed login attempts. Try again in ${mins} minute(s).`;
  }
  return null;
}

function recordLoginFail(key) {
  const now = Date.now();
  const rec = loginAttempts.get(key);
  if (!rec || now > rec.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOCK_WINDOW_MS });
  } else {
    rec.count += 1;
  }
}

function parseJson(val, fallback) {
  if (val == null) return fallback;
  if (typeof val === "object") return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

function removeUploadedImage(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith("/uploads/products/")) return;
  const fullPath = path.join(__dirname, "..", "public", imageUrl);
  fs.unlink(fullPath, () => {});
}

/* ==================== AUTH ==================== */

router.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: "Email and password required" });

    const normEmail = email.trim().toLowerCase();
    const limitKey = `${req.ip || "local"}|${normEmail}`;
    const lockErr = getRateLimitError(limitKey);
    if (lockErr) return res.status(429).json({ error: lockErr });

    const [rows] = await pool.query("SELECT * FROM users WHERE email = ? AND active = 1 LIMIT 1", [normEmail]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      recordLoginFail(limitKey);
      return res.status(401).json({ error: "Invalid email or password" });
    }

    loginAttempts.delete(limitKey);
    const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
    res.cookie("mv_session", signToken(user), {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      maxAge: 1000 * 60 * 60 * 24 * 30,
    });
    res.json({ ok: true, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/auth/logout", (req, res) => {
  res.clearCookie("mv_session");
  res.json({ ok: true });
});

router.post("/auth/change-password", requireApiAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) return res.status(400).json({ error: "All password fields are required" });
    if (String(newPassword).length < 6) return res.status(400).json({ error: "New password must be at least 6 characters" });

    const [rows] = await pool.query("SELECT * FROM users WHERE id = ? LIMIT 1", [req.user.id]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(currentPassword, user.password_hash))) {
      return res.status(400).json({ error: "Current password is incorrect" });
    }

    const hash = await bcrypt.hash(newPassword, 10);
    await pool.query("UPDATE users SET password_hash = ? WHERE id = ?", [hash, req.user.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ==================== BOOTSTRAP (ROLE-AWARE) ==================== */

router.get("/bootstrap", requireApiAuth, async (req, res) => {
  try {
    const isAdminUser = req.user.role === "admin";

    const [
      [settingsRows],
      [prodRows],
      [varRows],
      [orderRows],
      [itemRows],
      [expRows],
      [logRows],
      [supRows],
      [batchRows],
      [evRows],
      [noteRows],
    ] = await Promise.all([
      pool.query("SELECT * FROM shop_settings WHERE id = 1"),
      pool.query("SELECT * FROM products ORDER BY id ASC"),
      pool.query("SELECT * FROM product_variants"),
      pool.query("SELECT * FROM orders ORDER BY id ASC"),
      pool.query("SELECT * FROM order_items ORDER BY id ASC"),
      isAdminUser ? pool.query("SELECT * FROM expenses ORDER BY exp_date DESC, id DESC") : Promise.resolve([[]]),
      pool.query("SELECT * FROM stock_logs ORDER BY id DESC LIMIT 60"),
      pool.query("SELECT * FROM suppliers ORDER BY id ASC"),
      pool.query("SELECT * FROM purchase_batches ORDER BY id DESC"),
      pool.query("SELECT * FROM planner_events ORDER BY event_date ASC"),
      pool.query("SELECT * FROM customer_notes"),
    ]);

    const shop = settingsRows[0] || {
      name: "Mivora",
      phone: "",
      addr: "",
      bank: "",
      bank_name: "",
      bank_branch: "",
      bank_acc_name: "",
      bank_acc_no: "",
      note: "Thank you for choosing Mivora. Wear your aura.",
      currency: "LKR",
    };

    const variantsByProd = {};
    varRows.forEach((v) => {
      if (!variantsByProd[v.product_id]) variantsByProd[v.product_id] = {};
      variantsByProd[v.product_id][`${v.color}|${v.size}`] = Number(v.qty);
    });

    const P = prodRows.map((p) => ({
      id: p.id,
      name: p.name,
      cat: p.cat,
      sku: p.sku,
      cost: isAdminUser ? Number(p.cost) : 0,
      price: Number(p.price),
      thr: Number(p.thr),
      cols: parseJson(p.colors_json, []),
      img: p.image_url || "",
      arch: Boolean(p.archived),
      v: variantsByProd[p.id] || {},
    }));

    const itemsByOrder = {};
    itemRows.forEach((it) => {
      if (!itemsByOrder[it.order_id]) itemsByOrder[it.order_id] = [];
      itemsByOrder[it.order_id].push({
        id: it.id,
        p: it.product_id,
        name: it.product_name,
        c: it.color,
        s: it.size,
        q: Number(it.qty),
        pr: Number(it.unit_price),
        co: isAdminUser ? Number(it.unit_cost) : 0,
      });
    });

    const O = orderRows.map((o) => ({
      dbId: o.id,
      id: o.order_code,
      cust: o.cust_name,
      phone: o.phone,
      wa: o.wa || o.phone,
      addr: o.addr || "",
      ch: o.channel,
      pay: o.pay_method,
      st: Number(o.status),
      date: o.order_date,
      courier: o.courier || "Pronto",
      trk: o.tracking_no || "",
      ship: Number(o.ship_fee),
      disc: Number(o.discount),
      set: Boolean(o.cod_settled),
      rs: Boolean(o.restocked),
      items: itemsByOrder[o.id] || [],
    }));

    const X = expRows.map((x) => ({
      id: x.id,
      d: x.exp_date,
      cat: x.category,
      desc: x.description,
      amt: Number(x.amount),
    }));

    const log = logRows.map((l) => ({
      id: l.id,
      d: l.log_date,
      p: l.product_name,
      k: l.variant_label,
      q: Number(l.qty_change),
      n: l.note,
    }));

    const sup = supRows.map((s) => ({
      id: s.id,
      name: s.name,
      type: s.type,
      phone: s.phone,
      city: s.city,
    }));

    const B = batchRows.map((b) => ({
      dbId: b.id,
      id: b.batch_code,
      s: b.supplier_id,
      items: b.items_summary,
      line: b.product_id ? { p: b.product_id, c: b.color, q: parseJson(b.size_qty_json, {}) } : null,
      cost: isAdminUser ? Number(b.cost) : 0,
      adv: isAdminUser ? Number(b.advance) : 0,
      eta: b.eta,
      st: b.status,
      rcv: Boolean(b.received),
    }));

    const ev = evRows.map((e) => ({
      id: e.id,
      t: e.title,
      ty: e.event_type,
      d: e.event_date,
    }));

    const notes = {};
    noteRows.forEach((n) => {
      notes[n.phone] = n.note;
    });

    let users = [];
    if (isAdminUser) {
      const [uRows] = await pool.query("SELECT id, name, email, role, active, created_at FROM users ORDER BY id ASC");
      users = uRows;
    }

    res.json({
      user: req.user,
      cur: shop.currency || "LKR",
      shop: {
        name: shop.name || "Mivora",
        phone: shop.phone || "",
        addr: shop.addr || "",
        bank: shop.bank || "",
        bank_name: shop.bank_name || "",
        bank_branch: shop.bank_branch || "",
        bank_acc_name: shop.bank_acc_name || "",
        bank_acc_no: shop.bank_acc_no || "",
        note: shop.note || "",
      },
      P,
      O,
      X,
      log,
      sup,
      B,
      ev,
      notes,
      users,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ==================== PRODUCTS & IMAGES ==================== */

router.post("/products", requireApiAuth, uploadProductImage.single("image"), async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { name, cat, cost, price, thr, colors, sizes } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: "Product name required" });

    const colorList = [...new Set((colors || "Black").split(",").map((s) => s.trim()).filter(Boolean))];
    if (!colorList.length) colorList.push("Black");
    const sizeQty = parseJson(sizes, {});
    const imageUrl = req.file ? `/uploads/products/${req.file.filename}` : null;

    await conn.beginTransaction();
    const [[{ maxId }]] = await conn.query("SELECT COALESCE(MAX(id), 0) AS maxId FROM products");
    const prefix = name.trim().replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase() || "PRD";
    const sku = `MV-${prefix}${101 + Number(maxId)}`;

    const [ins] = await conn.query(
      "INSERT INTO products (name, cat, sku, cost, price, thr, colors_json, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        name.trim(),
        (cat || "General").trim(),
        sku,
        Math.max(0, Number(cost) || 0),
        Math.max(0, Number(price) || 0),
        Math.max(0, Number(thr) || 10),
        JSON.stringify(colorList),
        imageUrl,
      ]
    );

    const pid = ins.insertId;
    for (const c of colorList) {
      for (const s of SZ) {
        const q = Math.max(0, Math.floor(Number(sizeQty[s]) || 0));
        await conn.query("INSERT INTO product_variants (product_id, color, size, qty) VALUES (?, ?, ?, ?)", [pid, c, s, q]);
      }
    }

    await conn.commit();
    res.json({ ok: true, id: pid, sku });
  } catch (err) {
    await conn.rollback();
    if (req.file) removeUploadedImage(`/uploads/products/${req.file.filename}`);
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

router.patch("/products/:id", requireApiAuth, uploadProductImage.single("image"), async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    const isAdminUser = req.user.role === "admin";

    await conn.beginTransaction();
    const [[existing]] = await conn.query("SELECT * FROM products WHERE id = ? FOR UPDATE", [id]);
    if (!existing) throw new Error("Product not found");

    const fields = [];
    const vals = [];

    if (req.body.name !== undefined && req.body.name.trim()) { fields.push("name = ?"); vals.push(req.body.name.trim()); }
    if (req.body.cat !== undefined && req.body.cat.trim()) { fields.push("cat = ?"); vals.push(req.body.cat.trim()); }
    if (req.body.cost !== undefined && isAdminUser) { fields.push("cost = ?"); vals.push(Math.max(0, Number(req.body.cost) || 0)); }
    if (req.body.price !== undefined) { fields.push("price = ?"); vals.push(Math.max(0, Number(req.body.price) || 0)); }
    if (req.body.thr !== undefined) { fields.push("thr = ?"); vals.push(Math.max(0, Number(req.body.thr) || 0)); }
    if (req.body.archived !== undefined) { fields.push("archived = ?"); vals.push(req.body.archived ? 1 : 0); }

    // Sync colorways & clean up orphaned variants for removed colors
    if (req.body.colors !== undefined) {
      const colorList = [...new Set(String(req.body.colors).split(",").map((s) => s.trim()).filter(Boolean))];
      if (colorList.length) {
        fields.push("colors_json = ?");
        vals.push(JSON.stringify(colorList));

        const placeholders = colorList.map(() => "?").join(",");
        await conn.query(
          `DELETE FROM product_variants WHERE product_id = ? AND color NOT IN (${placeholders})`,
          [id, ...colorList]
        );

        for (const c of colorList) {
          for (const s of SZ) {
            await conn.query("INSERT IGNORE INTO product_variants (product_id, color, size, qty) VALUES (?, ?, ?, 0)", [id, c, s]);
          }
        }
      }
    }

    let oldImageToDelete = null;
    if (req.file) {
      fields.push("image_url = ?");
      vals.push(`/uploads/products/${req.file.filename}`);
      oldImageToDelete = existing.image_url;
    }

    if (fields.length) {
      vals.push(id);
      await conn.query(`UPDATE products SET ${fields.join(", ")} WHERE id = ?`, vals);
    }

    await conn.commit();
    if (oldImageToDelete) removeUploadedImage(oldImageToDelete);
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    if (req.file) removeUploadedImage(`/uploads/products/${req.file.filename}`);
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

router.delete("/products/:id", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [[{ cnt }]] = await pool.query("SELECT COUNT(*) AS cnt FROM order_items WHERE product_id = ?", [id]);
    if (cnt > 0) return res.status(400).json({ error: "Product is used in orders. Archive it instead." });

    const [[existing]] = await pool.query("SELECT image_url FROM products WHERE id = ?", [id]);
    await pool.query("DELETE FROM products WHERE id = ?", [id]);
    if (existing && existing.image_url) removeUploadedImage(existing.image_url);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/products/:id/stock", requireApiAuth, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    const { color, size, delta, note } = req.body;
    const change = Math.trunc(Number(delta) || 0);
    if (!color || !size || !change) return res.status(400).json({ error: "Invalid stock adjustment" });

    await conn.beginTransaction();
    const [[prod]] = await conn.query("SELECT name FROM products WHERE id = ?", [id]);
    if (!prod) throw new Error("Product not found");

    await conn.query(
      `INSERT INTO product_variants (product_id, color, size, qty) VALUES (?, ?, ?, GREATEST(0, ?))
       ON DUPLICATE KEY UPDATE qty = GREATEST(0, qty + ?)`,
      [id, color, size, change, change]
    );
    await conn.query(
      "INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note, created_by) VALUES (?, ?, ?, ?, ?, ?)",
      [todayISO(), prod.name, `${color} / ${size}`, change, note || "Manual adjust", req.user.id]
    );

    await conn.commit();
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

/* ==================== ORDERS ==================== */

router.post("/orders", requireApiAuth, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { cust, phone, wa, addr, ch, pay, ship, disc, items } = req.body;
    if (!cust || !cust.trim() || !Array.isArray(items) || !items.length) {
      return res.status(400).json({ error: "Customer and at least one item are required" });
    }

    // Strict positive integer quantity validation
    const cleanItems = items.map((it) => {
      const q = Number(it.q);
      if (!Number.isInteger(q) || q <= 0) {
        throw new Error("Item quantity must be a positive whole number (1 or more)");
      }
      return { p: Number(it.p), c: String(it.c || ""), s: String(it.s || ""), q };
    });

    await conn.beginTransaction();

    // Aggregate needed qty per variant in case same variant appears twice in one order
    const needed = {};
    cleanItems.forEach((it) => {
      const key = `${it.p}|${it.c}|${it.s}`;
      needed[key] = (needed[key] || 0) + it.q;
    });

    for (const [key, reqQty] of Object.entries(needed)) {
      const [pid, c, s] = key.split("|");
      const [[vRow]] = await conn.query(
        "SELECT qty FROM product_variants WHERE product_id = ? AND color = ? AND size = ? FOR UPDATE",
        [Number(pid), c, s]
      );
      const have = vRow ? Number(vRow.qty) : 0;
      if (have < reqQty) {
        throw new Error(`Not enough stock for ${c}/${s} (requested ${reqQty}, only ${have} left)`);
      }
    }

    const [[maxRow]] = await conn.query("SELECT COALESCE(MAX(id), 0) AS m FROM orders");
    const orderCode = `MV-${1001 + Number(maxRow.m)}`;

    const [ins] = await conn.query(
      `INSERT INTO orders (order_code, cust_name, phone, wa, addr, channel, pay_method, status, order_date, courier, tracking_no, ship_fee, discount, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 'Pronto', '', ?, ?, ?)`,
      [
        orderCode,
        cust.trim(),
        (phone || wa || "0700000000").trim(),
        (wa || phone || "").trim(),
        (addr || "").trim(),
        ch || "WhatsApp",
        pay || "COD",
        todayISO(),
        Math.max(0, Number(ship) || 0),
        Math.max(0, Number(disc) || 0),
        req.user.id,
      ]
    );

    const orderId = ins.insertId;
    for (const it of cleanItems) {
      const [[prod]] = await conn.query("SELECT name, price, cost FROM products WHERE id = ?", [it.p]);
      if (!prod) throw new Error("Selected product no longer exists");

      await conn.query(
        `INSERT INTO order_items (order_id, product_id, product_name, color, size, qty, unit_price, unit_cost)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [orderId, it.p, prod.name, it.c, it.s, it.q, Number(prod.price), Number(prod.cost)]
      );
      await conn.query(
        "UPDATE product_variants SET qty = GREATEST(0, qty - ?) WHERE product_id = ? AND color = ? AND size = ?",
        [it.q, it.p, it.c, it.s]
      );
      await conn.query(
        "INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note, created_by) VALUES (?, ?, ?, ?, ?, ?)",
        [todayISO(), prod.name, `${it.c} / ${it.s}`, -it.q, `Order ${orderCode}`, req.user.id]
      );
    }

    await conn.commit();
    res.json({ ok: true, order_code: orderCode });
  } catch (err) {
    await conn.rollback();
    res.status(400).json({ error: err.message });
  } finally {
    conn.release();
  }
});

router.patch("/orders/:code", requireApiAuth, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const code = req.params.code;
    const { status, restock, courier, trk, wa, cust, phone, addr, ch, pay, ship, disc, cod_settled } = req.body;

    await conn.beginTransaction();
    const [[order]] = await conn.query("SELECT * FROM orders WHERE order_code = ? FOR UPDATE", [code]);
    if (!order) throw new Error("Order not found");

    const fields = [];
    const vals = [];

    if (status !== undefined && Number(status) !== Number(order.status)) {
      const newSt = Number(status);
      const [items] = await conn.query("SELECT * FROM order_items WHERE order_id = ?", [order.id]);

      if (newSt >= 5 && !order.restocked && (newSt === 6 || restock)) {
        for (const it of items) {
          if (it.product_id) {
            await conn.query(
              "UPDATE product_variants SET qty = qty + ? WHERE product_id = ? AND color = ? AND size = ?",
              [it.qty, it.product_id, it.color, it.size]
            );
            await conn.query(
              "INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note, created_by) VALUES (?, ?, ?, ?, ?, ?)",
              [todayISO(), it.product_name, `${it.color} / ${it.size}`, it.qty, `${newSt === 6 ? "Cancel" : "Return"} ${code}`, req.user.id]
            );
          }
        }
        fields.push("restocked = 1");
      }

      if (newSt < 5 && order.restocked) {
        for (const it of items) {
          const [[vRow]] = await conn.query(
            "SELECT qty FROM product_variants WHERE product_id = ? AND color = ? AND size = ? FOR UPDATE",
            [it.product_id, it.color, it.size]
          );
          if (!vRow || Number(vRow.qty) < it.qty) throw new Error("Not enough stock to reopen this order");
        }
        for (const it of items) {
          await conn.query(
            "UPDATE product_variants SET qty = qty - ? WHERE product_id = ? AND color = ? AND size = ?",
            [it.qty, it.product_id, it.color, it.size]
          );
          await conn.query(
            "INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note, created_by) VALUES (?, ?, ?, ?, ?, ?)",
            [todayISO(), it.product_name, `${it.color} / ${it.size}`, -it.qty, `Reopen ${code}`, req.user.id]
          );
        }
        fields.push("restocked = 0");
      }

      if (newSt >= 2 && newSt < 5 && !order.tracking_no && trk === undefined) {
        fields.push("tracking_no = ?");
        vals.push("TRK" + Math.floor(480000 + Math.random() * 99999));
      }

      fields.push("status = ?");
      vals.push(newSt);
    }

    if (cust !== undefined && cust.trim()) { fields.push("cust_name = ?"); vals.push(cust.trim()); }
    if (phone !== undefined) { fields.push("phone = ?"); vals.push(phone.trim()); }
    if (wa !== undefined) { fields.push("wa = ?"); vals.push(wa.trim()); }
    if (addr !== undefined) { fields.push("addr = ?"); vals.push(addr.trim()); }
    if (ch !== undefined) { fields.push("channel = ?"); vals.push(ch); }
    if (pay !== undefined) { fields.push("pay_method = ?"); vals.push(pay); }
    if (ship !== undefined) { fields.push("ship_fee = ?"); vals.push(Math.max(0, Number(ship) || 0)); }
    if (disc !== undefined) { fields.push("discount = ?"); vals.push(Math.max(0, Number(disc) || 0)); }
    if (courier !== undefined) { fields.push("courier = ?"); vals.push(courier); }
    if (trk !== undefined) { fields.push("tracking_no = ?"); vals.push(trk.trim()); }
    if (cod_settled !== undefined) { fields.push("cod_settled = ?"); vals.push(cod_settled ? 1 : 0); }

    if (fields.length) {
      vals.push(order.id);
      await conn.query(`UPDATE orders SET ${fields.join(", ")} WHERE id = ?`, vals);
    }

    await conn.commit();
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    res.status(400).json({ error: err.message });
  } finally {
    conn.release();
  }
});

router.delete("/orders/:code", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    await pool.query("DELETE FROM orders WHERE order_code = ?", [req.params.code]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/orders/settle-cod", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const { code } = req.body || {};
    if (code) {
      await pool.query("UPDATE orders SET cod_settled = 1 WHERE order_code = ? AND pay_method = 'COD'", [code]);
    } else {
      await pool.query("UPDATE orders SET cod_settled = 1 WHERE pay_method = 'COD' AND status IN (3, 4) AND cod_settled = 0");
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Size / Color Exchange (Restocks old variant, deducts new variant, logs both)
router.post("/orders/:code/exchange", requireApiAuth, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const code = req.params.code;
    const { itemId, newColor, newSize } = req.body || {};
    if (!itemId || !newColor || !newSize) {
      return res.status(400).json({ error: "Item, new color, and new size are required" });
    }

    await conn.beginTransaction();
    const [[order]] = await conn.query("SELECT * FROM orders WHERE order_code = ? FOR UPDATE", [code]);
    if (!order) throw new Error("Order not found");
    if (order.status >= 5 || order.restocked) {
      throw new Error("Cannot exchange items on a returned or cancelled order");
    }

    const [[item]] = await conn.query(
      "SELECT * FROM order_items WHERE id = ? AND order_id = ? FOR UPDATE",
      [Number(itemId), order.id]
    );
    if (!item) throw new Error("Order item not found");
    if (!item.product_id) throw new Error("Original product no longer exists in catalog");
    if (item.color === newColor && item.size === newSize) {
      throw new Error("Selected color and size are already on this order");
    }

    // Check stock availability of the new variant
    const [[targetVar]] = await conn.query(
      "SELECT qty FROM product_variants WHERE product_id = ? AND color = ? AND size = ? FOR UPDATE",
      [item.product_id, newColor, newSize]
    );
    const have = targetVar ? Number(targetVar.qty) : 0;
    if (have < item.qty) {
      throw new Error(`Not enough stock for ${newColor} / ${newSize} (need ${item.qty}, only ${have} left)`);
    }

    // 1. Return old variant to stock
    await conn.query(
      `INSERT INTO product_variants (product_id, color, size, qty) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE qty = qty + ?`,
      [item.product_id, item.color, item.size, item.qty, item.qty]
    );

    // 2. Deduct new variant from stock
    await conn.query(
      "UPDATE product_variants SET qty = qty - ? WHERE product_id = ? AND color = ? AND size = ?",
      [item.qty, item.product_id, newColor, newSize]
    );

    // 3. Update order item
    await conn.query("UPDATE order_items SET color = ?, size = ? WHERE id = ?", [newColor, newSize, item.id]);

    // 4. Write audit entries in stock_logs
    const labelOld = `${item.color} / ${item.size}`;
    const labelNew = `${newColor} / ${newSize}`;
    await conn.query(
      "INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note, created_by) VALUES (?, ?, ?, ?, ?, ?)",
      [todayISO(), item.product_name, labelOld, item.qty, `Exchange in ${code} → ${labelNew}`, req.user.id]
    );
    await conn.query(
      "INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note, created_by) VALUES (?, ?, ?, ?, ?, ?)",
      [todayISO(), item.product_name, labelNew, -item.qty, `Exchange out ${code} ← ${labelOld}`, req.user.id]
    );

    await conn.commit();
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    res.status(400).json({ error: err.message });
  } finally {
    conn.release();
  }
});

/* ==================== EXPENSES (ADMIN) ==================== */

router.post("/expenses", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const { d, cat, desc, amt } = req.body;
    await pool.query(
      "INSERT INTO expenses (exp_date, category, description, amount, created_by) VALUES (?, ?, ?, ?, ?)",
      [d || todayISO(), cat || "Misc", desc || "", Math.max(0, Number(amt) || 0), req.user.id]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/expenses/:id", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    await pool.query("DELETE FROM expenses WHERE id = ?", [Number(req.params.id)]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ==================== SUPPLIERS & BATCHES ==================== */

router.post("/suppliers", requireApiAuth, async (req, res) => {
  try {
    const { name, type, phone, city } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: "Supplier name required" });
    await pool.query("INSERT INTO suppliers (name, type, phone, city) VALUES (?, ?, ?, ?)", [
      name.trim(), type || "Wholesaler", phone || "", city || ""
    ]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/suppliers/:id", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [[{ cnt }]] = await pool.query("SELECT COUNT(*) AS cnt FROM purchase_batches WHERE supplier_id = ?", [id]);
    if (cnt > 0) return res.status(400).json({ error: "Supplier has purchase batches and cannot be deleted." });
    await pool.query("DELETE FROM suppliers WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/batches", requireApiAuth, async (req, res) => {
  try {
    const { supplier_id, product_id, color, sizes, cost, adv, eta } = req.body;
    const [[prod]] = await pool.query("SELECT name FROM products WHERE id = ?", [product_id]);
    if (!prod) return res.status(400).json({ error: "Product not found" });

    const totalQty = Object.values(sizes || {}).reduce((a, b) => a + Math.max(0, Number(b || 0)), 0);
    if (!totalQty) return res.status(400).json({ error: "Enter at least one size quantity" });

    const [[maxRow]] = await pool.query("SELECT COALESCE(MAX(id), 0) AS m FROM purchase_batches");
    const batchCode = `B-${201 + Number(maxRow.m)}`;
    const summary = `${prod.name} (${color}) ×${totalQty}`;

    await pool.query(
      `INSERT INTO purchase_batches (batch_code, supplier_id, items_summary, product_id, color, size_qty_json, cost, advance, eta, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Ordered')`,
      [batchCode, Number(supplier_id), summary, Number(product_id), color, JSON.stringify(sizes), Math.max(0, Number(cost) || 0), Math.max(0, Number(adv) || 0), eta || todayISO()]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/batches/:id", requireApiAuth, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    const { status, updateCost } = req.body;

    await conn.beginTransaction();
    const [[batch]] = await conn.query("SELECT * FROM purchase_batches WHERE id = ? FOR UPDATE", [id]);
    if (!batch) throw new Error("Batch not found");
    if (batch.received && status !== "Received") throw new Error("Already received batch cannot be reverted");

    let rcv = batch.received;
    if (status === "Received" && !batch.received && batch.product_id) {
      const [[prod]] = await conn.query("SELECT name FROM products WHERE id = ?", [batch.product_id]);
      const sizes = parseJson(batch.size_qty_json, {});
      let totalPieces = 0;

      for (const [s, qty] of Object.entries(sizes)) {
        const n = Math.max(0, Math.floor(Number(qty) || 0));
        if (n > 0) {
          totalPieces += n;
          await conn.query(
            `INSERT INTO product_variants (product_id, color, size, qty) VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE qty = qty + ?`,
            [batch.product_id, batch.color, s, n, n]
          );
          await conn.query(
            "INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note, created_by) VALUES (?, ?, ?, ?, ?, ?)",
            [todayISO(), prod.name, `${batch.color} / ${s}`, n, `Batch ${batch.batch_code}`, req.user.id]
          );
        }
      }

      if (updateCost && req.user.role === "admin" && totalPieces > 0 && Number(batch.cost) > 0) {
        const unitCost = Math.round(Number(batch.cost) / totalPieces);
        await conn.query("UPDATE products SET cost = ? WHERE id = ?", [unitCost, batch.product_id]);
      }
      rcv = 1;
    }

    await conn.query("UPDATE purchase_batches SET status = ?, received = ? WHERE id = ?", [status, rcv, id]);
    await conn.commit();
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    res.status(400).json({ error: err.message });
  } finally {
    conn.release();
  }
});

/* ==================== PLANNER EVENTS & CUSTOMER NOTES ==================== */

router.post("/events", requireApiAuth, async (req, res) => {
  try {
    const { t, ty, d } = req.body;
    await pool.query("INSERT INTO planner_events (title, event_type, event_date) VALUES (?, ?, ?)", [t, ty || "Drop", d || todayISO()]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/events/:id", requireApiAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { t, ty, d } = req.body || {};
    const fields = [];
    const vals = [];
    if (t !== undefined && t.trim()) { fields.push("title = ?"); vals.push(t.trim()); }
    if (ty !== undefined && ty.trim()) { fields.push("event_type = ?"); vals.push(ty.trim()); }
    if (d !== undefined && d.trim()) { fields.push("event_date = ?"); vals.push(d.trim()); }
    if (!fields.length) return res.json({ ok: true });
    vals.push(id);
    await pool.query(`UPDATE planner_events SET ${fields.join(", ")} WHERE id = ?`, vals);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/events/:id", requireApiAuth, async (req, res) => {
  try {
    await pool.query("DELETE FROM planner_events WHERE id = ?", [Number(req.params.id)]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/notes/:phone", requireApiAuth, async (req, res) => {
  try {
    await pool.query(
      "INSERT INTO customer_notes (phone, note) VALUES (?, ?) ON DUPLICATE KEY UPDATE note = ?",
      [req.params.phone, req.body.note || "", req.body.note || ""]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ==================== SETTINGS & MULTI-USER MANAGEMENT ==================== */

router.put("/settings", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const { name, phone, addr, bank_name, bank_branch, bank_acc_name, bank_acc_no, note, currency } = req.body;
    const summaryBank = [bank_name, bank_branch, bank_acc_name, bank_acc_no].filter(Boolean).join(" · ");

    await pool.query(
      `UPDATE shop_settings
       SET name = ?, phone = ?, addr = ?, bank = ?, bank_name = ?, bank_branch = ?, bank_acc_name = ?, bank_acc_no = ?, note = ?, currency = ?
       WHERE id = 1`,
      [
        name || "Mivora",
        phone || "",
        addr || "",
        summaryBank,
        bank_name || "",
        bank_branch || "",
        bank_acc_name || "",
        bank_acc_no || "",
        note || "",
        currency || "LKR",
      ]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/users", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: "All fields required" });
    if (String(password).length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });

    const hash = await bcrypt.hash(password, 10);
    await pool.query("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)", [
      name.trim(), email.trim().toLowerCase(), hash, role === "admin" ? "admin" : "staff"
    ]);
    res.json({ ok: true });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") return res.status(400).json({ error: "Email already exists" });
    res.status(500).json({ error: err.message });
  }
});

// Admin edit user role / name / reset password
router.patch("/users/:id", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, role, password } = req.body || {};
    const fields = [];
    const vals = [];

    if (name !== undefined && name.trim()) {
      fields.push("name = ?");
      vals.push(name.trim());
    }
    if (role !== undefined) {
      if (id === req.user.id && role !== "admin") {
        return res.status(400).json({ error: "You cannot demote your own admin account" });
      }
      fields.push("role = ?");
      vals.push(role === "admin" ? "admin" : "staff");
    }
    if (password !== undefined && String(password).length > 0) {
      if (String(password).length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters" });
      }
      const hash = await bcrypt.hash(String(password), 10);
      fields.push("password_hash = ?");
      vals.push(hash);
    }

    if (!fields.length) return res.json({ ok: true });
    vals.push(id);
    await pool.query(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`, vals);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/users/:id", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (id === req.user.id) return res.status(400).json({ error: "Cannot delete your own account" });
    await pool.query("DELETE FROM users WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ==================== FULL MYSQL JSON BACKUP (ADMIN) ==================== */

router.get("/admin/backup", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const tables = [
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
    ];
    const data = {};
    for (const tbl of tables) {
      const [rows] = await pool.query(`SELECT * FROM ${tbl}`);
      data[tbl] = rows;
    }
    const [users] = await pool.query("SELECT id, name, email, role, active, created_at FROM users");
    data.users = users;

    const payload = {
      app: "Mivora Studio",
      version: "2.5",
      exported_at: new Date().toISOString(),
      tables: data,
    };

    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", `attachment; filename="mivora-mysql-backup-${todayISO()}.json"`);
    res.send(JSON.stringify(payload, null, 2));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/admin/restore", requireApiAuth, requireAdmin, async (req, res) => {
  const backup = req.body;
  if (!backup || backup.app !== "Mivora Studio" || !backup.tables || typeof backup.tables !== "object") {
    return res.status(400).json({ error: "Invalid Mivora Studio backup file." });
  }

  const ALLOWED_TABLES = [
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
  ];

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");

    for (const tbl of ALLOWED_TABLES) {
      const rows = backup.tables[tbl];
      if (!Array.isArray(rows)) continue;

      // Read valid columns from live schema so extra/missing keys never break SQL
      const [colRows] = await conn.query(`SHOW COLUMNS FROM \`${tbl}\``);
      const validCols = new Set(colRows.map((c) => c.Field));

      await conn.query(`DELETE FROM \`${tbl}\``);

      for (const row of rows) {
        const keys = Object.keys(row).filter((k) => validCols.has(k));
        if (!keys.length) continue;

        const vals = keys.map((k) => {
          const val = row[k];
          if (val !== null && typeof val === "object") return JSON.stringify(val);
          return val;
        });

        const colSql = keys.map((k) => `\`${k}\``).join(", ");
        const placeholders = keys.map(() => "?").join(", ");
        await conn.query(`INSERT INTO \`${tbl}\` (${colSql}) VALUES (${placeholders})`, vals);
      }
    }

    await conn.query("SET FOREIGN_KEY_CHECKS = 1");
    await conn.commit();
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    await conn.query("SET FOREIGN_KEY_CHECKS = 1").catch(() => {});
    res.status(400).json({ error: "Restore failed: " + err.message });
  } finally {
    conn.release();
  }
});

/* ==================== ADMIN CLEAR ==================== */

router.post("/admin/clear", requireApiAuth, requireAdmin, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const [imgs] = await conn.query("SELECT image_url FROM products WHERE image_url IS NOT NULL");
    await conn.beginTransaction();
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");
    for (const tbl of ["order_items", "orders", "product_variants", "products", "expenses", "stock_logs", "purchase_batches", "suppliers", "planner_events", "customer_notes"]) {
      await conn.query(`TRUNCATE TABLE ${tbl}`);
    }
    await conn.query("SET FOREIGN_KEY_CHECKS = 1");
    await conn.commit();
    imgs.forEach((r) => removeUploadedImage(r.image_url));
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

/* ==================== PUBLIC ORDER TRACKING (NO LOGIN) ==================== */

router.get("/public/track", async (req, res) => {
  try {
    const code = String(req.query.code || "").trim().toUpperCase();
    const rawPhone = String(req.query.phone || "").replace(/\D/g, "");
    if (!code || rawPhone.length < 9) {
      return res.status(400).json({ error: "Enter a valid Order ID and Phone Number" });
    }

    const tail9 = rawPhone.slice(-9);
    const [[order]] = await pool.query("SELECT * FROM orders WHERE UPPER(order_code) = ? LIMIT 1", [code]);
    if (!order) {
      return res.status(404).json({ error: "Order not found. Check your Order ID and Phone Number." });
    }

    const dbPhone = String(order.phone || "").replace(/\D/g, "").slice(-9);
    const dbWa = String(order.wa || "").replace(/\D/g, "").slice(-9);
    if (tail9 !== dbPhone && tail9 !== dbWa) {
      return res.status(404).json({ error: "Order not found. Check your Order ID and Phone Number." });
    }

    const [items] = await pool.query(
      "SELECT product_name, color, size, qty, unit_price FROM order_items WHERE order_id = ?",
      [order.id]
    );
    const [[shop]] = await pool.query("SELECT name, phone, currency FROM shop_settings WHERE id = 1");

    const subtotal = items.reduce((s, i) => s + Number(i.unit_price) * Number(i.qty), 0);
    const total = subtotal + Number(order.ship_fee || 0) - Number(order.discount || 0);

    // Return only privacy-safe customer info (first name only, no home address)
    res.json({
      id: order.order_code,
      firstName: String(order.cust_name || "").trim().split(" ")[0] || "Customer",
      status: Number(order.status),
      date: order.order_date,
      courier: order.courier || "Courier",
      trk: order.tracking_no || "",
      pay: order.pay_method,
      total,
      currency: (shop && shop.currency) || "LKR",
      shopName: (shop && shop.name) || "Mivora",
      shopPhone: (shop && shop.phone) || "",
      items: items.map((i) => ({ name: i.product_name, c: i.color, s: i.size, q: Number(i.qty) })),
    });
  } catch (err) {
    res.status(500).json({ error: "Unable to look up order right now" });
  }
});

module.exports = router;