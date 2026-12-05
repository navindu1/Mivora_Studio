const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();

const { pool } = require("../config/db");
const { signToken, cookieOptions, clearSessionCookie, requireApiAuth, requireAdmin } = require("../middleware/auth");
const { uploadProductImage, uploadToSupabase, deleteFromSupabase } = require("../middleware/upload");
const { loadHub, cleanUrl } = require("../lib/hub");
const { validateOrderStatus, createRateLimiter, computeAdminSummary } = require("../lib/business");

const SZ = ["XS", "S", "M", "L", "XL", "XXL"];

const todayISO = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

const loginLimiter = createRateLimiter(8, 15 * 60 * 1000);
const trackLimiter = createRateLimiter(30, 10 * 60 * 1000);

function parseJson(val, fallback) {
  if (val == null) return fallback;
  if (typeof val === "object") return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

/* ==================== AUTH ==================== */

router.post("/auth/setup", async (req, res) => {
  const client = await pool.connect();
  try {
    const { name, email, password } = req.body || {};
    const cleanName = String(name || "").trim();
    const normEmail = String(email || "").trim().toLowerCase();
    const cleanPass = String(password || "");
    if (!cleanName || !normEmail || cleanPass.length < 6) {
      return res.status(400).json({ error: "Name, valid email, and password (6+ chars) are required" });
    }

    await client.query("BEGIN");
    const cntRes = await client.query("SELECT COUNT(*)::int AS cnt FROM users");
    if (cntRes.rows[0].cnt > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Studio admin is already configured. Please sign in." });
    }

    const hash = await bcrypt.hash(cleanPass, 10);
    const ins = await client.query(
      "INSERT INTO users (name, email, password_hash, role, active) VALUES ($1, $2, $3, 'admin', TRUE) RETURNING id, name, email, role",
      [cleanName, normEmail, hash]
    );
    await client.query("COMMIT");

    const user = ins.rows[0];
    res.cookie("mv_session", signToken(user), cookieOptions(req));
    res.json({ ok: true, user });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

router.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: "Email and password required" });

    const normEmail = email.trim().toLowerCase();
    const limitKey = `${req.ip || "local"}|${normEmail}`;
    const lockErr = loginLimiter.check(limitKey);
    if (lockErr) return res.status(429).json({ error: lockErr });

    const { rows } = await pool.query("SELECT * FROM users WHERE email = $1 AND active = TRUE LIMIT 1", [normEmail]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      loginLimiter.hit(limitKey);
      return res.status(401).json({ error: "Invalid email or password" });
    }

    loginLimiter.reset(limitKey);
    res.cookie("mv_session", signToken(user), cookieOptions(req));
    res.json({ ok: true, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/auth/logout", (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

router.post("/auth/change-password", requireApiAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) return res.status(400).json({ error: "All password fields are required" });
    if (String(newPassword).length < 6) return res.status(400).json({ error: "New password must be at least 6 characters" });

    const { rows } = await pool.query("SELECT * FROM users WHERE id = $1 LIMIT 1", [req.user.id]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(currentPassword, user.password_hash))) {
      return res.status(400).json({ error: "Current password is incorrect" });
    }

    const hash = await bcrypt.hash(newPassword, 10);
    await pool.query("UPDATE users SET password_hash = $1 WHERE id = $2", [hash, req.user.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ==================== BOOTSTRAP ==================== */

router.get("/bootstrap", requireApiAuth, async (req, res) => {
  try {
    const isAdminUser = req.user.role === "admin";

    const [
      settingsRes,
      prodRes,
      varRes,
      orderRes,
      itemRes,
      expRes,
      logRes,
      supRes,
      batchRes,
      evRes,
      noteRes,
    ] = await Promise.all([
      pool.query("SELECT * FROM shop_settings WHERE id = 1"),
      pool.query("SELECT * FROM products ORDER BY id ASC"),
      pool.query("SELECT * FROM product_variants"),
      pool.query("SELECT * FROM orders ORDER BY id ASC"),
      pool.query("SELECT * FROM order_items ORDER BY id ASC"),
      isAdminUser ? pool.query("SELECT * FROM expenses ORDER BY exp_date DESC, id DESC") : Promise.resolve({ rows: [] }),
      pool.query("SELECT * FROM stock_logs ORDER BY id DESC LIMIT 60"),
      pool.query("SELECT * FROM suppliers ORDER BY id ASC"),
      pool.query("SELECT * FROM purchase_batches ORDER BY id DESC"),
      pool.query("SELECT * FROM planner_events ORDER BY event_date ASC"),
      pool.query("SELECT * FROM customer_notes"),
    ]);

    const shop = settingsRes.rows[0] || {
      name: "Mivora", phone: "", addr: "", bank: "",
      bank_name: "", bank_branch: "", bank_acc_name: "", bank_acc_no: "",
      note: "Thank you for choosing Mivora. Wear your aura.", currency: "LKR",
    };

    const variantsByProd = {};
    varRes.rows.forEach((v) => {
      if (!variantsByProd[v.product_id]) variantsByProd[v.product_id] = {};
      variantsByProd[v.product_id][`${v.color}|${v.size}`] = Number(v.qty);
    });

    const P = prodRes.rows.map((p) => ({
      id: p.id,
      name: p.name,
      cat: p.cat,
      sku: p.sku,
      fabric: p.fabric || "",
      desc: p.description || "",
      cost: isAdminUser ? Number(p.cost) : 0,
      price: Number(p.price),
      thr: Number(p.thr),
      cols: parseJson(p.colors_json, []),
      sizes: parseJson(p.sizes_json, SZ),
      img: p.image_url || "",
      imgs: parseJson(p.color_images_json, {}),
      arch: Boolean(p.archived),
      v: variantsByProd[p.id] || {},
    }));

    const itemsByOrder = {};
    itemRes.rows.forEach((it) => {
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

    const O = orderRes.rows.map((o) => ({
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

    const X = expRes.rows.map((x) => ({
      id: x.id, d: x.exp_date, cat: x.category, desc: x.description, amt: Number(x.amount),
    }));

    const log = logRes.rows.map((l) => ({
      id: l.id, d: l.log_date, p: l.product_name, k: l.variant_label, q: Number(l.qty_change), n: l.note,
    }));

    const sup = supRes.rows.map((s) => ({
      id: s.id, name: s.name, type: s.type, phone: s.phone, city: s.city,
    }));

    const B = batchRes.rows.map((b) => ({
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

    const ev = evRes.rows.map((e) => ({
      id: e.id, t: e.title, ty: e.event_type, d: e.event_date,
    }));

    const notes = {};
    noteRes.rows.forEach((n) => { notes[n.phone] = n.note; });

    let users = [];
    if (isAdminUser) {
      const uRes = await pool.query("SELECT id, name, email, role, active, created_at FROM users ORDER BY id ASC");
      users = uRes.rows;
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
      P, O, X, log, sup, B, ev, notes, users,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ==================== REAL-TIME ADMIN DASHBOARD SUMMARY ==================== */

router.get("/admin/summary", requireApiAuth, async (req, res) => {
  try {
    const isAdminUser = req.user.role === "admin";
    const [settingsRes, prodRes, varRes, orderRes, itemRes, expRes] = await Promise.all([
      pool.query("SELECT name, currency FROM shop_settings WHERE id = 1"),
      pool.query("SELECT id, cat, price, thr, archived FROM products"),
      pool.query("SELECT product_id, qty FROM product_variants"),
      pool.query("SELECT id, status, order_date, pay_method, ship_fee, discount, cod_settled FROM orders"),
      pool.query("SELECT order_id, unit_price, unit_cost, qty FROM order_items"),
      isAdminUser
        ? pool.query("SELECT exp_date, amount FROM expenses")
        : Promise.resolve({ rows: [] }),
    ]);

    const shop = settingsRes.rows[0] || { name: "Mivora", currency: "LKR" };
    const summary = computeAdminSummary({
      products: prodRes.rows,
      variants: varRes.rows,
      orders: orderRes.rows,
      orderItems: itemRes.rows,
      expenses: expRes.rows,
      todayStr: todayISO(),
      isAdmin: isAdminUser,
    });

    res.setHeader("Cache-Control", "no-store");
    res.json({
      ...summary,
      currency: shop.currency || "LKR",
      shopName: shop.name || "Mivora",
      isAdmin: isAdminUser,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ==================== PRODUCTS, SIZES & COLOR PHOTOS ==================== */

function normalizeList(input, fallback) {
  let arr = [];
  if (Array.isArray(input)) arr = input;
  else if (typeof input === "string") {
    try {
      const parsed = JSON.parse(input);
      arr = Array.isArray(parsed) ? parsed : input.split(",");
    } catch {
      arr = input.split(",");
    }
  }
  const clean = [...new Set(arr.map((s) => String(s || "").trim()).filter(Boolean))];
  return clean.length ? clean : fallback;
}

function collectAllProductUrls(imageUrl, colorImagesJson) {
  const urls = new Set();
  if (imageUrl) urls.add(imageUrl);
  const map = parseJson(colorImagesJson, {});
  Object.values(map).forEach((arr) => {
    if (Array.isArray(arr)) arr.forEach((u) => { if (u) urls.add(u); });
  });
  return [...urls];
}

router.post("/products", requireApiAuth, uploadProductImage.single("image"), async (req, res) => {
  const client = await pool.connect();
  let uploadedUrl = null;
  try {
    const { name, cat, fabric, desc, cost, price, thr, colors, sizesList, sizes } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: "Product name required" });

    const rawCols = normalizeList(colors, ["Black"]);
    const seenCol = new Set();
    const colorList = [];
    for (const c of rawCols) {
      const cap = c.replace(/\b\w/g, (ch) => ch.toUpperCase());
      if (!seenCol.has(cap.toLowerCase())) {
        seenCol.add(cap.toLowerCase());
        colorList.push(cap);
      }
    }

    const activeSizes = normalizeList(sizesList, ["S", "M", "L"]);
    const sizeQty = parseJson(sizes, {});

    if (req.file) uploadedUrl = await uploadToSupabase(req.file);
    const colorImgs = uploadedUrl ? { [colorList[0]]: [uploadedUrl] } : {};

    await client.query("BEGIN");
    const seqRes = await client.query("SELECT nextval(pg_get_serial_sequence('products', 'id'))::int AS id");
    const pid = seqRes.rows[0].id;
    const prefix = name.trim().replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase() || "PRD";
    const sku = `MV-${prefix}${100 + pid}`;
    const safeCost = req.user.role === "admin" ? Math.max(0, Number(cost) || 0) : 0;

    await client.query(
      `INSERT INTO products (id, name, cat, sku, fabric, description, cost, price, thr, colors_json, sizes_json, image_url, color_images_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11::jsonb, $12, $13::jsonb)`,
      [
        pid, name.trim(), (cat || "General").trim(), sku,
        String(fabric || "").trim(), String(desc || "").trim(),
        safeCost, Math.max(0, Number(price) || 0),
        Math.max(0, Number(thr) || 10),
        JSON.stringify(colorList), JSON.stringify(activeSizes),
        uploadedUrl, JSON.stringify(colorImgs),
      ]
    );
    for (const c of colorList) {
      for (const s of activeSizes) {
        const q = Math.max(0, Math.floor(Number(sizeQty[s]) || 0));
        await client.query(
          "INSERT INTO product_variants (product_id, color, size, qty) VALUES ($1, $2, $3, $4)",
          [pid, c, s, q]
        );
      }
    }

    await client.query("COMMIT");
    res.json({ ok: true, id: pid, sku });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    if (uploadedUrl) await deleteFromSupabase(uploadedUrl);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

router.patch("/products/:id", requireApiAuth, uploadProductImage.single("image"), async (req, res) => {
  const client = await pool.connect();
  let uploadedUrl = null;
  try {
    const id = Number(req.params.id);
    const isAdminUser = req.user.role === "admin";
    if (req.file) uploadedUrl = await uploadToSupabase(req.file);

    await client.query("BEGIN");
    const exRes = await client.query("SELECT * FROM products WHERE id = $1 FOR UPDATE", [id]);
    const existing = exRes.rows[0];
    if (!existing) throw new Error("Product not found");

    const fields = [];
    const vals = [];
    const add = (col, val, cast = "") => {
      vals.push(val);
      fields.push(`${col} = $${vals.length}${cast}`);
    };

    if (req.body.name !== undefined && req.body.name.trim()) add("name", req.body.name.trim());
    if (req.body.cat !== undefined && req.body.cat.trim()) add("cat", req.body.cat.trim());
    if (req.body.fabric !== undefined) add("fabric", String(req.body.fabric || "").trim());
    if (req.body.desc !== undefined) add("description", String(req.body.desc || "").trim());
    if (req.body.cost !== undefined && isAdminUser) add("cost", Math.max(0, Number(req.body.cost) || 0));
    if (req.body.price !== undefined) add("price", Math.max(0, Number(req.body.price) || 0));
    if (req.body.thr !== undefined) add("thr", Math.max(0, Number(req.body.thr) || 0));
    if (req.body.archived !== undefined) add("archived", Boolean(req.body.archived));

    const currentColors = parseJson(existing.colors_json, ["Black"]);
    const currentSizes = parseJson(existing.sizes_json, SZ);
    const currentImgs = parseJson(existing.color_images_json, {});
    let nextColors = currentColors;
    let nextSizes = currentSizes;
    let imgsChanged = false;
    let syncVariants = false;

    if (req.body.colors !== undefined) {
      const rawNext = normalizeList(req.body.colors, currentColors);
      const seen = new Set();
      nextColors = [];
      for (const c of rawNext) {
        const cap = c.replace(/\b\w/g, (ch) => ch.toUpperCase());
        if (!seen.has(cap.toLowerCase())) {
          seen.add(cap.toLowerCase());
          nextColors.push(cap);
        }
      }

      // Safely migrate legacy lowercase colors (e.g. 'red' -> 'Red') without losing stock or photos
      for (const newC of nextColors) {
        const legacyOld = currentColors.find((oldC) => oldC !== newC && oldC.toLowerCase() === newC.toLowerCase());
        if (legacyOld) {
          const { rows: oldVars } = await client.query(
            "SELECT size, qty FROM product_variants WHERE product_id = $1 AND color = $2",
            [id, legacyOld]
          );
          for (const ov of oldVars) {
            await client.query(
              `INSERT INTO product_variants (product_id, color, size, qty) VALUES ($1, $2, $3, $4)
               ON CONFLICT (product_id, color, size) DO UPDATE SET qty = product_variants.qty + EXCLUDED.qty`,
              [id, newC, ov.size, Number(ov.qty) || 0]
            );
          }
          await client.query("DELETE FROM product_variants WHERE product_id = $1 AND color = $2", [id, legacyOld]);
          if (Array.isArray(currentImgs[legacyOld])) {
            currentImgs[newC] = [...(currentImgs[newC] || []), ...currentImgs[legacyOld]];
            delete currentImgs[legacyOld];
            imgsChanged = true;
          }
        }
      }

      add("colors_json", JSON.stringify(nextColors), "::jsonb");
      if (imgsChanged) add("color_images_json", JSON.stringify(currentImgs), "::jsonb");
      syncVariants = true;
    }

    if (req.body.sizesList !== undefined) {
      nextSizes = normalizeList(req.body.sizesList, currentSizes);
      add("sizes_json", JSON.stringify(nextSizes), "::jsonb");
      syncVariants = true;
    }

    if (syncVariants) {
      await client.query(
        "DELETE FROM product_variants WHERE product_id = $1 AND (NOT (color = ANY($2::text[])) OR NOT (size = ANY($3::text[])))",
        [id, nextColors, nextSizes]
      );
      for (const c of nextColors) {
        for (const s of nextSizes) {
          await client.query(
            "INSERT INTO product_variants (product_id, color, size, qty) VALUES ($1, $2, $3, 0) ON CONFLICT (product_id, color, size) DO NOTHING",
            [id, c, s]
          );
        }
      }
    }

    let oldImageToDelete = null;
    if (uploadedUrl) {
      add("image_url", uploadedUrl);
      oldImageToDelete = existing.image_url;
    }

    if (fields.length) {
      vals.push(id);
      await client.query(`UPDATE products SET ${fields.join(", ")} WHERE id = $${vals.length}`, vals);
    }

    await client.query("COMMIT");
    if (oldImageToDelete) await deleteFromSupabase(oldImageToDelete);
    res.json({ ok: true });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    if (uploadedUrl) await deleteFromSupabase(uploadedUrl);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Upload a photo for a specific colorway
router.post("/products/:id/photos", requireApiAuth, uploadProductImage.single("image"), async (req, res) => {
  const client = await pool.connect();
  let uploadedUrl = null;
  try {
    const id = Number(req.params.id);
    const color = String(req.body.color || "").trim();
    if (!req.file) return res.status(400).json({ error: "Please select an image file" });

    uploadedUrl = await uploadToSupabase(req.file);

    await client.query("BEGIN");
    const exRes = await client.query("SELECT colors_json, image_url, color_images_json FROM products WHERE id = $1 FOR UPDATE", [id]);
    const existing = exRes.rows[0];
    if (!existing) throw new Error("Product not found");

    const cols = parseJson(existing.colors_json, ["Black"]);
    const targetColor = color || cols[0] || "Default";
    const map = parseJson(existing.color_images_json, {});
    if (!Array.isArray(map[targetColor])) map[targetColor] = [];
    map[targetColor].push(uploadedUrl);

    const coverUrl = existing.image_url || uploadedUrl;
    await client.query(
      "UPDATE products SET color_images_json = $1::jsonb, image_url = $2 WHERE id = $3",
      [JSON.stringify(map), coverUrl, id]
    );

    await client.query("COMMIT");
    res.json({ ok: true, url: uploadedUrl, imgs: map });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    if (uploadedUrl) await deleteFromSupabase(uploadedUrl);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Atomic Batch Stock Matrix Update (Saves all edited cells in ONE transaction)
router.post("/products/:id/stock/batch", requireApiAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const id = Number(req.params.id);
    const { updates, note } = req.body || {};
    if (!Array.isArray(updates) || !updates.length) {
      return res.status(400).json({ error: "No stock changes provided" });
    }

    await client.query("BEGIN");
    const prodRes = await client.query("SELECT name FROM products WHERE id = $1 FOR UPDATE", [id]);
    const prod = prodRes.rows[0];
    if (!prod) throw new Error("Product not found");

    const varRes = await client.query(
      "SELECT color, size, qty FROM product_variants WHERE product_id = $1 FOR UPDATE",
      [id]
    );
    const curMap = new Map();
    varRes.rows.forEach((r) => curMap.set(`${r.color}|${r.size}`, Number(r.qty) || 0));

    let changed = 0;
    const cleanNote = String(note || "Stock matrix update").trim().slice(0, 200);

    for (const u of updates) {
      const color = String(u.color || "").trim();
      const size = String(u.size || "").trim();
      if (!color || !size) continue;

      const target = Math.max(0, Math.floor(Number(u.qty) || 0));
      const key = `${color}|${size}`;
      const oldQty = curMap.has(key) ? curMap.get(key) : 0;
      const delta = target - oldQty;
      if (delta === 0) continue;

      await client.query(
        `INSERT INTO product_variants (product_id, color, size, qty)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (product_id, color, size)
         DO UPDATE SET qty = EXCLUDED.qty`,
        [id, color, size, target]
      );
      await client.query(
        "INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note, created_by) VALUES ($1, $2, $3, $4, $5, $6)",
        [todayISO(), prod.name, `${color} / ${size}`, delta, cleanNote, req.user.id]
      );
      curMap.set(key, target);
      changed += 1;
    }

    await client.query("COMMIT");
    res.json({ ok: true, changed });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Delete a single photo from a colorway
router.delete("/products/:id/photos", requireApiAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const id = Number(req.params.id);
    const { color, url } = req.body || {};
    if (!url) return res.status(400).json({ error: "Photo URL required" });

    await client.query("BEGIN");
    const exRes = await client.query("SELECT image_url, color_images_json FROM products WHERE id = $1 FOR UPDATE", [id]);
    const existing = exRes.rows[0];
    if (!existing) throw new Error("Product not found");

    const map = parseJson(existing.color_images_json, {});
    if (color && Array.isArray(map[color])) {
      map[color] = map[color].filter((u) => u !== url);
      if (!map[color].length) delete map[color];
    } else {
      Object.keys(map).forEach((k) => {
        if (Array.isArray(map[k])) {
          map[k] = map[k].filter((u) => u !== url);
          if (!map[k].length) delete map[k];
        }
      });
    }

    let nextCover = existing.image_url;
    if (nextCover === url) {
      const remaining = Object.values(map).flat().filter(Boolean);
      nextCover = remaining[0] || null;
    }

    await client.query(
      "UPDATE products SET color_images_json = $1::jsonb, image_url = $2 WHERE id = $3",
      [JSON.stringify(map), nextCover, id]
    );
    await client.query("COMMIT");

    await deleteFromSupabase(url);
    res.json({ ok: true, imgs: map });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

router.delete("/products/:id", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const cntRes = await pool.query("SELECT COUNT(*)::int AS cnt FROM order_items WHERE product_id = $1", [id]);
    if (cntRes.rows[0].cnt > 0) return res.status(400).json({ error: "Product is used in orders. Archive it instead." });

    const exRes = await pool.query("SELECT image_url, color_images_json FROM products WHERE id = $1", [id]);
    await pool.query("DELETE FROM products WHERE id = $1", [id]);
    if (exRes.rows[0]) {
      const urls = collectAllProductUrls(exRes.rows[0].image_url, exRes.rows[0].color_images_json);
      await Promise.all(urls.map((u) => deleteFromSupabase(u)));
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/products/:id/stock", requireApiAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const id = Number(req.params.id);
    const { color, size, delta, note } = req.body;
    const change = Math.trunc(Number(delta) || 0);
    if (!color || !size || !change) return res.status(400).json({ error: "Invalid stock adjustment" });

    await client.query("BEGIN");
    const prodRes = await client.query("SELECT name FROM products WHERE id = $1", [id]);
    const prod = prodRes.rows[0];
    if (!prod) throw new Error("Product not found");

    await client.query(
      `INSERT INTO product_variants (product_id, color, size, qty)
       VALUES ($1, $2, $3, GREATEST(0, $4::int))
       ON CONFLICT (product_id, color, size)
       DO UPDATE SET qty = GREATEST(0, product_variants.qty + $4::int)`,
      [id, color, size, change]
    );
    await client.query(
      "INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note, created_by) VALUES ($1, $2, $3, $4, $5, $6)",
      [todayISO(), prod.name, `${color} / ${size}`, change, note || "Manual adjust", req.user.id]
    );

    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

/* ==================== ORDERS & SIZE EXCHANGE ==================== */

router.post("/orders", requireApiAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const { cust, phone, wa, addr, ch, pay, ship, disc, items } = req.body;
    if (!cust || !cust.trim() || !Array.isArray(items) || !items.length) {
      return res.status(400).json({ error: "Customer and at least one item are required" });
    }

    const cleanItems = items.map((it) => {
      const q = Number(it.q);
      if (!Number.isInteger(q) || q <= 0) throw new Error("Item quantity must be a positive whole number");
      return { p: Number(it.p), c: String(it.c || ""), s: String(it.s || ""), q };
    });

    await client.query("BEGIN");

    const needed = {};
    cleanItems.forEach((it) => {
      const key = `${it.p}|${it.c}|${it.s}`;
      needed[key] = (needed[key] || 0) + it.q;
    });

    for (const [key, reqQty] of Object.entries(needed)) {
      const [pid, c, s] = key.split("|");
      const vRes = await client.query(
        "SELECT qty FROM product_variants WHERE product_id = $1 AND color = $2 AND size = $3 FOR UPDATE",
        [Number(pid), c, s]
      );
      const have = vRes.rows[0] ? Number(vRes.rows[0].qty) : 0;
      if (have < reqQty) throw new Error(`Not enough stock for ${c}/${s} (requested ${reqQty}, only ${have} left)`);
    }

    const seqRes = await client.query("SELECT nextval(pg_get_serial_sequence('orders', 'id'))::int AS id");
    const orderId = seqRes.rows[0].id;
    const orderCode = `MV-${1000 + orderId}`;

    await client.query(
      `INSERT INTO orders (id, order_code, cust_name, phone, wa, addr, channel, pay_method, status, order_date, courier, tracking_no, ship_fee, discount, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, $9, 'Pronto', '', $10, $11, $12)`,
      [
        orderId, orderCode, cust.trim(), (phone || wa || "0700000000").trim(),
        (wa || phone || "").trim(), (addr || "").trim(), ch || "WhatsApp",
        pay || "COD", todayISO(), Math.max(0, Number(ship) || 0),
        Math.max(0, Number(disc) || 0), req.user.id,
      ]
    );
    for (const it of cleanItems) {
      const prodRes = await client.query("SELECT name, price, cost FROM products WHERE id = $1", [it.p]);
      const prod = prodRes.rows[0];
      if (!prod) throw new Error("Selected product no longer exists");

      await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, color, size, qty, unit_price, unit_cost)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [orderId, it.p, prod.name, it.c, it.s, it.q, Number(prod.price), Number(prod.cost)]
      );
      await client.query(
        "UPDATE product_variants SET qty = GREATEST(0, qty - $1) WHERE product_id = $2 AND color = $3 AND size = $4",
        [it.q, it.p, it.c, it.s]
      );
      await client.query(
        "INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note, created_by) VALUES ($1, $2, $3, $4, $5, $6)",
        [todayISO(), prod.name, `${it.c} / ${it.s}`, -it.q, `Order ${orderCode}`, req.user.id]
      );
    }

    await client.query("COMMIT");
    res.json({ ok: true, order_code: orderCode });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

router.patch("/orders/:code", requireApiAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const code = req.params.code;
    const { status, restock, courier, trk, wa, cust, phone, addr, ch, pay, ship, disc, cod_settled } = req.body;

    await client.query("BEGIN");
    const oRes = await client.query("SELECT * FROM orders WHERE order_code = $1 FOR UPDATE", [code]);
    const order = oRes.rows[0];
    if (!order) throw new Error("Order not found");

    const fields = [];
    const vals = [];
    const add = (col, val) => { vals.push(val); fields.push(`${col} = $${vals.length}`); };

    if (status !== undefined) {
      const newSt = validateOrderStatus(status);
      if (newSt !== Number(order.status)) {
      const { rows: items } = await client.query("SELECT * FROM order_items WHERE order_id = $1", [order.id]);

      if (newSt >= 5 && !order.restocked && (newSt === 6 || restock)) {
        for (const it of items) {
          if (it.product_id) {
            await client.query(
              "UPDATE product_variants SET qty = qty + $1 WHERE product_id = $2 AND color = $3 AND size = $4",
              [it.qty, it.product_id, it.color, it.size]
            );
            await client.query(
              "INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note, created_by) VALUES ($1, $2, $3, $4, $5, $6)",
              [todayISO(), it.product_name, `${it.color} / ${it.size}`, it.qty, `${newSt === 6 ? "Cancel" : "Return"} ${code}`, req.user.id]
            );
          }
        }
        add("restocked", true);
      }

      if (newSt < 5 && order.restocked) {
        for (const it of items) {
          const vRes = await client.query(
            "SELECT qty FROM product_variants WHERE product_id = $1 AND color = $2 AND size = $3 FOR UPDATE",
            [it.product_id, it.color, it.size]
          );
          if (!vRes.rows[0] || Number(vRes.rows[0].qty) < it.qty) throw new Error("Not enough stock to reopen this order");
        }
        for (const it of items) {
          await client.query(
            "UPDATE product_variants SET qty = qty - $1 WHERE product_id = $2 AND color = $3 AND size = $4",
            [it.qty, it.product_id, it.color, it.size]
          );
          await client.query(
            "INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note, created_by) VALUES ($1, $2, $3, $4, $5, $6)",
            [todayISO(), it.product_name, `${it.color} / ${it.size}`, -it.qty, `Reopen ${code}`, req.user.id]
          );
        }
        add("restocked", false);
      }

      if (newSt >= 2 && newSt < 5 && !order.tracking_no && trk === undefined) {
        add("tracking_no", "TRK" + Math.floor(480000 + Math.random() * 99999));
      }
      add("status", newSt);
      }
    }

    if (cust !== undefined && cust.trim()) add("cust_name", cust.trim());
    if (phone !== undefined) add("phone", phone.trim());
    if (wa !== undefined) add("wa", wa.trim());
    if (addr !== undefined) add("addr", addr.trim());
    if (ch !== undefined) add("channel", ch);
    if (pay !== undefined) add("pay_method", pay);
    if (ship !== undefined) add("ship_fee", Math.max(0, Number(ship) || 0));
    if (disc !== undefined) add("discount", Math.max(0, Number(disc) || 0));
    if (courier !== undefined) add("courier", courier);
    if (trk !== undefined) add("tracking_no", trk.trim());
    if (cod_settled !== undefined) add("cod_settled", Boolean(cod_settled));

    if (fields.length) {
      vals.push(order.id);
      await client.query(`UPDATE orders SET ${fields.join(", ")} WHERE id = $${vals.length}`, vals);
    }

    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

router.delete("/orders/:code", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const delRes = await pool.query("DELETE FROM orders WHERE order_code = $1", [req.params.code]);
    if (delRes.rowCount === 0) return res.status(404).json({ error: "Order not found" });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/orders/settle-cod", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const { code } = req.body || {};
    if (code) {
      await pool.query("UPDATE orders SET cod_settled = TRUE WHERE order_code = $1 AND pay_method = 'COD'", [code]);
    } else {
      await pool.query("UPDATE orders SET cod_settled = TRUE WHERE pay_method = 'COD' AND status IN (3, 4) AND cod_settled = FALSE");
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/orders/:code/exchange", requireApiAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const code = req.params.code;
    const { itemId, newColor, newSize } = req.body || {};
    if (!itemId || !newColor || !newSize) return res.status(400).json({ error: "Item, new color, and new size are required" });

    await client.query("BEGIN");
    const oRes = await client.query("SELECT * FROM orders WHERE order_code = $1 FOR UPDATE", [code]);
    const order = oRes.rows[0];
    if (!order) throw new Error("Order not found");
    if (order.status >= 5 || order.restocked) throw new Error("Cannot exchange items on a returned or cancelled order");

    const itRes = await client.query("SELECT * FROM order_items WHERE id = $1 AND order_id = $2 FOR UPDATE", [Number(itemId), order.id]);
    const item = itRes.rows[0];
    if (!item) throw new Error("Order item not found");
    if (!item.product_id) throw new Error("Original product no longer exists in catalog");
    if (item.color === newColor && item.size === newSize) throw new Error("Selected color and size are already on this order");

    const tRes = await client.query(
      "SELECT qty FROM product_variants WHERE product_id = $1 AND color = $2 AND size = $3 FOR UPDATE",
      [item.product_id, newColor, newSize]
    );
    const have = tRes.rows[0] ? Number(tRes.rows[0].qty) : 0;
    if (have < item.qty) throw new Error(`Not enough stock for ${newColor} / ${newSize} (need ${item.qty}, only ${have} left)`);

    await client.query(
      `INSERT INTO product_variants (product_id, color, size, qty) VALUES ($1, $2, $3, $4)
       ON CONFLICT (product_id, color, size) DO UPDATE SET qty = product_variants.qty + EXCLUDED.qty`,
      [item.product_id, item.color, item.size, item.qty]
    );
    await client.query(
      "UPDATE product_variants SET qty = qty - $1 WHERE product_id = $2 AND color = $3 AND size = $4",
      [item.qty, item.product_id, newColor, newSize]
    );
    await client.query("UPDATE order_items SET color = $1, size = $2 WHERE id = $3", [newColor, newSize, item.id]);

    const labelOld = `${item.color} / ${item.size}`;
    const labelNew = `${newColor} / ${newSize}`;
    await client.query(
      "INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note, created_by) VALUES ($1, $2, $3, $4, $5, $6)",
      [todayISO(), item.product_name, labelOld, item.qty, `Exchange in ${code} → ${labelNew}`, req.user.id]
    );
    await client.query(
      "INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note, created_by) VALUES ($1, $2, $3, $4, $5, $6)",
      [todayISO(), item.product_name, labelNew, -item.qty, `Exchange out ${code} ← ${labelOld}`, req.user.id]
    );

    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

/* ==================== EXPENSES (ADMIN) ==================== */

router.post("/expenses", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const { d, cat, desc, amt } = req.body;
    await pool.query(
      "INSERT INTO expenses (exp_date, category, description, amount, created_by) VALUES ($1, $2, $3, $4, $5)",
      [d || todayISO(), cat || "Misc", desc || "", Math.max(0, Number(amt) || 0), req.user.id]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/expenses/:id", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    await pool.query("DELETE FROM expenses WHERE id = $1", [Number(req.params.id)]);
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
    await pool.query("INSERT INTO suppliers (name, type, phone, city) VALUES ($1, $2, $3, $4)", [
      name.trim(), type || "Wholesaler", phone || "", city || "",
    ]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/suppliers/:id", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const cntRes = await pool.query("SELECT COUNT(*)::int AS cnt FROM purchase_batches WHERE supplier_id = $1", [id]);
    if (cntRes.rows[0].cnt > 0) return res.status(400).json({ error: "Supplier has purchase batches and cannot be deleted." });
    await pool.query("DELETE FROM suppliers WHERE id = $1", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/batches", requireApiAuth, async (req, res) => {
  try {
    const { supplier_id, product_id, color, sizes, cost, adv, eta } = req.body;
    const prodRes = await pool.query("SELECT name FROM products WHERE id = $1", [product_id]);
    const prod = prodRes.rows[0];
    if (!prod) return res.status(400).json({ error: "Product not found" });

    const totalQty = Object.values(sizes || {}).reduce((a, b) => a + Math.max(0, Number(b || 0)), 0);
    if (!totalQty) return res.status(400).json({ error: "Enter at least one size quantity" });

    const seqRes = await pool.query("SELECT nextval(pg_get_serial_sequence('purchase_batches', 'id'))::int AS id");
    const batchId = seqRes.rows[0].id;
    const batchCode = `B-${200 + batchId}`;
    const summary = `${prod.name} (${color}) ×${totalQty}`;
    const isAdminUser = req.user.role === "admin";
    const safeCost = isAdminUser ? Math.max(0, Number(cost) || 0) : 0;
    const safeAdv = isAdminUser ? Math.max(0, Number(adv) || 0) : 0;

    await pool.query(
      `INSERT INTO purchase_batches (id, batch_code, supplier_id, items_summary, product_id, color, size_qty_json, cost, advance, eta, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, 'Ordered')`,
      [batchId, batchCode, Number(supplier_id), summary, Number(product_id), color, JSON.stringify(sizes), safeCost, safeAdv, eta || todayISO()]
    );
    res.json({ ok: true, batch_code: batchCode });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/batches/:id", requireApiAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const id = Number(req.params.id);
    const { status, updateCost } = req.body;

    await client.query("BEGIN");
    const bRes = await client.query("SELECT * FROM purchase_batches WHERE id = $1 FOR UPDATE", [id]);
    const batch = bRes.rows[0];
    if (!batch) throw new Error("Batch not found");
    if (batch.received && status !== "Received") throw new Error("Already received batch cannot be reverted");

    let rcv = batch.received;
    if (status === "Received" && !batch.received && batch.product_id) {
      const prodRes = await client.query("SELECT name FROM products WHERE id = $1", [batch.product_id]);
      const prod = prodRes.rows[0];
      const sizes = parseJson(batch.size_qty_json, {});
      let totalPieces = 0;

      for (const [s, qty] of Object.entries(sizes)) {
        const n = Math.max(0, Math.floor(Number(qty) || 0));
        if (n > 0) {
          totalPieces += n;
          await client.query(
            `INSERT INTO product_variants (product_id, color, size, qty) VALUES ($1, $2, $3, $4)
             ON CONFLICT (product_id, color, size) DO UPDATE SET qty = product_variants.qty + EXCLUDED.qty`,
            [batch.product_id, batch.color, s, n]
          );
          await client.query(
            "INSERT INTO stock_logs (log_date, product_name, variant_label, qty_change, note, created_by) VALUES ($1, $2, $3, $4, $5, $6)",
            [todayISO(), prod.name, `${batch.color} / ${s}`, n, `Batch ${batch.batch_code}`, req.user.id]
          );
        }
      }

      if (updateCost && req.user.role === "admin" && totalPieces > 0 && Number(batch.cost) > 0) {
        const unitCost = Math.round(Number(batch.cost) / totalPieces);
        await client.query("UPDATE products SET cost = $1 WHERE id = $2", [unitCost, batch.product_id]);
      }
      rcv = true;
    }

    await client.query("UPDATE purchase_batches SET status = $1, received = $2 WHERE id = $3", [status, rcv, id]);
    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

/* ==================== PLANNER & NOTES ==================== */

router.post("/events", requireApiAuth, async (req, res) => {
  try {
    const { t, ty, d } = req.body || {};
    const title = String(t || "").trim();
    if (!title) return res.status(400).json({ error: "Event title is required" });
    await pool.query("INSERT INTO planner_events (title, event_type, event_date) VALUES ($1, $2, $3)", [title, ty || "Drop", d || todayISO()]);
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
    const add = (col, val) => { vals.push(val); fields.push(`${col} = $${vals.length}`); };
    if (t !== undefined && t.trim()) add("title", t.trim());
    if (ty !== undefined && ty.trim()) add("event_type", ty.trim());
    if (d !== undefined && d.trim()) add("event_date", d.trim());
    if (!fields.length) return res.json({ ok: true });
    vals.push(id);
    await pool.query(`UPDATE planner_events SET ${fields.join(", ")} WHERE id = $${vals.length}`, vals);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/events/:id", requireApiAuth, async (req, res) => {
  try {
    await pool.query("DELETE FROM planner_events WHERE id = $1", [Number(req.params.id)]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/notes/:phone", requireApiAuth, async (req, res) => {
  try {
    await pool.query(
      "INSERT INTO customer_notes (phone, note) VALUES ($1, $2) ON CONFLICT (phone) DO UPDATE SET note = EXCLUDED.note",
      [req.params.phone, req.body.note || ""]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ==================== SETTINGS & USERS ==================== */

router.put("/settings", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const { name, phone, addr, bank_name, bank_branch, bank_acc_name, bank_acc_no, note, currency } = req.body;
    const summaryBank = [bank_name, bank_branch, bank_acc_name, bank_acc_no].filter(Boolean).join(" · ");

    await pool.query(
      `UPDATE shop_settings
       SET name = $1, phone = $2, addr = $3, bank = $4, bank_name = $5, bank_branch = $6, bank_acc_name = $7, bank_acc_no = $8, note = $9, currency = $10
       WHERE id = 1`,
      [name || "Mivora", phone || "", addr || "", summaryBank, bank_name || "", bank_branch || "", bank_acc_name || "", bank_acc_no || "", note || "", currency || "LKR"]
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
    await pool.query("INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4)", [
      name.trim(), email.trim().toLowerCase(), hash, role === "admin" ? "admin" : "staff",
    ]);
    res.json({ ok: true });
  } catch (err) {
    if (err.code === "23505") return res.status(400).json({ error: "Email already exists" });
    res.status(500).json({ error: err.message });
  }
});

router.patch("/users/:id", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, role, password } = req.body || {};
    const fields = [];
    const vals = [];
    const add = (col, val) => { vals.push(val); fields.push(`${col} = $${vals.length}`); };

    if (name !== undefined && name.trim()) add("name", name.trim());
    if (role !== undefined) {
      if (id === req.user.id && role !== "admin") return res.status(400).json({ error: "You cannot demote your own admin account" });
      add("role", role === "admin" ? "admin" : "staff");
    }
    if (password !== undefined && String(password).length > 0) {
      if (String(password).length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });
      add("password_hash", await bcrypt.hash(String(password), 10));
    }

    if (!fields.length) return res.json({ ok: true });
    vals.push(id);
    await pool.query(`UPDATE users SET ${fields.join(", ")} WHERE id = $${vals.length}`, vals);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/users/:id", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (id === req.user.id) return res.status(400).json({ error: "Cannot delete your own account" });
    await pool.query("DELETE FROM users WHERE id = $1", [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ==================== LINK HUB (admin) ==================== */

const HUB_ICON_KEYS = new Set(Object.keys(require("../public/js/hub-icons.js").ICONS));
const hubStr = (v, max) => String(v ?? "").trim().slice(0, max);

router.get("/hub", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    res.json(await loadHub({ onlyActive: false }));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/hub/settings", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    const logo = b.logo_url ? String(b.logo_url).slice(0, 1000) : null;
    await pool.query(
      `UPDATE hub_settings SET title=$1, tagline=$2, bio=$3, footer=$4, logo_url=$5, updated_at=NOW() WHERE id=1`,
      [hubStr(b.title, 120) || "Mivora Studio", hubStr(b.tagline, 160), hubStr(b.bio, 400), hubStr(b.footer, 160), logo]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function readHubLink(body) {
  const label = hubStr(body.label, 120);
  const url = cleanUrl(body.url);
  if (!label) return { error: "Link name is required" };
  if (!url) return { error: "Enter a valid link (https://…, tel:…, mailto:…)" };
  return {
    label,
    url,
    sub: hubStr(body.sub, 160),
    icon: HUB_ICON_KEYS.has(body.icon) ? body.icon : "link",
    icon_url: body.icon_url ? String(body.icon_url).slice(0, 1000) : null,
    featured: !!body.featured,
    active: body.active !== false,
  };
}

router.post("/hub/links", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const d = readHubLink(req.body || {});
    if (d.error) return res.status(400).json({ error: d.error });
    const { rows } = await pool.query("SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM hub_links");
    await pool.query(
      `INSERT INTO hub_links (label, sub, url, icon, icon_url, featured, active, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [d.label, d.sub, d.url, d.icon, d.icon_url, d.featured, d.active, rows[0].n]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// NOTE: registered before "/hub/links/:id" so "reorder" is not read as an id.
router.post("/hub/links/reorder", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Number.isInteger) : [];
    for (let i = 0; i < ids.length; i++) {
      await pool.query("UPDATE hub_links SET sort_order = $1 WHERE id = $2", [i, ids[i]]);
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/hub/links/:id", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const body = req.body || {};
    // quick toggle (active switch) without re-validating everything
    if (Object.keys(body).length === 1 && body.active !== undefined) {
      await pool.query("UPDATE hub_links SET active = $1 WHERE id = $2", [!!body.active, id]);
      return res.json({ ok: true });
    }
    const d = readHubLink(body);
    if (d.error) return res.status(400).json({ error: d.error });
    await pool.query(
      `UPDATE hub_links SET label=$1, sub=$2, url=$3, icon=$4, icon_url=$5, featured=$6, active=$7 WHERE id=$8`,
      [d.label, d.sub, d.url, d.icon, d.icon_url, d.featured, d.active, id]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/hub/links/:id", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    await pool.query("DELETE FROM hub_links WHERE id = $1", [Number(req.params.id)]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Logo / custom link-icon image upload → returns a public URL
router.post("/hub/upload", requireApiAuth, requireAdmin, (req, res) => {
  uploadProductImage.single("image")(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: "No image received" });
    try {
      res.json({ url: await uploadToSupabase(req.file) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });
});

/* ==================== BACKUP, RESTORE & CLEAR ==================== */

const BACKUP_TABLES = [
  "shop_settings",
  "suppliers",
  "products",
  "product_variants",
  "orders",
  "order_items",
  "expenses",
  "stock_logs",
  "purchase_batches",
  "planner_events",
  "customer_notes",
];

router.get("/admin/backup", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const data = {};
    for (const tbl of BACKUP_TABLES) {
      const { rows } = await pool.query(`SELECT * FROM ${tbl}`);
      data[tbl] = rows;
    }
    const { rows: users } = await pool.query("SELECT id, name, email, role, active, created_at FROM users");
    data.users = users;

    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", `attachment; filename="mivora-supabase-backup-${todayISO()}.json"`);
    res.send(JSON.stringify({ app: "Mivora Studio", version: "3.0-pg", exported_at: new Date().toISOString(), tables: data }, null, 2));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/admin/restore", requireApiAuth, requireAdmin, async (req, res) => {
  const backup = req.body;
  if (!backup || backup.app !== "Mivora Studio" || !backup.tables || typeof backup.tables !== "object") {
    return res.status(400).json({ error: "Invalid Mivora Studio backup file." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Delete in reverse foreign-key order
    for (const tbl of [...BACKUP_TABLES].reverse()) {
      await client.query(`DELETE FROM ${tbl}`);
    }

    // Insert in parent-first order
    for (const tbl of BACKUP_TABLES) {
      const rows = backup.tables[tbl];
      if (!Array.isArray(rows) || !rows.length) continue;

      const colRes = await client.query(
        "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1",
        [tbl]
      );
      const colTypes = new Map(colRes.rows.map((c) => [c.column_name, c.data_type]));

      for (const row of rows) {
        const keys = Object.keys(row).filter((k) => colTypes.has(k));
        if (!keys.length) continue;

        const vals = keys.map((k) => {
          let val = row[k];
          const dt = colTypes.get(k);
          if (dt === "boolean") return Boolean(val);
          if (dt === "jsonb" && val !== null && typeof val !== "string") return JSON.stringify(val);
          return val;
        });

        const colSql = keys.map((k) => `"${k}"`).join(", ");
        const phSql = keys.map((_, i) => `$${i + 1}`).join(", ");
        await client.query(`INSERT INTO ${tbl} (${colSql}) VALUES (${phSql})`, vals);
      }

      // Sync SERIAL sequence after explicit ID inserts
      if (colTypes.has("id") && tbl !== "shop_settings") {
        await client.query(`SELECT setval(pg_get_serial_sequence('${tbl}', 'id'), COALESCE((SELECT MAX(id) FROM ${tbl}), 1), true)`);
      }
    }

    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    res.status(400).json({ error: "Restore failed: " + err.message });
  } finally {
    client.release();
  }
});

router.post("/admin/clear", requireApiAuth, requireAdmin, async (req, res) => {
  try {
    const { rows: prods } = await pool.query("SELECT image_url, color_images_json FROM products");
    await pool.query(
      "TRUNCATE TABLE order_items, orders, product_variants, products, expenses, stock_logs, purchase_batches, suppliers, planner_events, customer_notes RESTART IDENTITY CASCADE"
    );
    const allUrls = prods.flatMap((r) => collectAllProductUrls(r.image_url, r.color_images_json));
    await Promise.all(allUrls.map((u) => deleteFromSupabase(u)));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ==================== PUBLIC ORDER TRACKING ==================== */

router.get("/public/track", async (req, res) => {
  try {
    const trackKey = `track|${req.ip || "local"}`;
    const limitErr = trackLimiter.check(trackKey);
    if (limitErr) return res.status(429).json({ error: limitErr });
    trackLimiter.hit(trackKey);

    const code = String(req.query.code || "").trim().toUpperCase();
    const rawPhone = String(req.query.phone || "").replace(/\D/g, "");
    if (!code || rawPhone.length < 9) return res.status(400).json({ error: "Enter a valid Order ID and Phone Number" });

    const tail9 = rawPhone.slice(-9);
    const oRes = await pool.query("SELECT * FROM orders WHERE UPPER(order_code) = $1 LIMIT 1", [code]);
    const order = oRes.rows[0];
    if (!order) return res.status(404).json({ error: "Order not found. Check your Order ID and Phone Number." });

    const dbPhone = String(order.phone || "").replace(/\D/g, "").slice(-9);
    const dbWa = String(order.wa || "").replace(/\D/g, "").slice(-9);
    if (tail9 !== dbPhone && tail9 !== dbWa) return res.status(404).json({ error: "Order not found. Check your Order ID and Phone Number." });

    const { rows: items } = await pool.query("SELECT product_name, color, size, qty, unit_price FROM order_items WHERE order_id = $1", [order.id]);
    const sRes = await pool.query("SELECT name, phone, currency FROM shop_settings WHERE id = 1");
    const shop = sRes.rows[0];

    const subtotal = items.reduce((s, i) => s + Number(i.unit_price) * Number(i.qty), 0);
    const total = subtotal + Number(order.ship_fee || 0) - Number(order.discount || 0);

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
  } catch {
    res.status(500).json({ error: "Unable to look up order right now" });
  }
});

/* ==================== SUPABASE KEEP-ALIVE CRON ==================== */

router.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT id FROM shop_settings LIMIT 1");
    res.setHeader("Cache-Control", "no-store");
    res.json({ ok: true, db: "active", ts: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;