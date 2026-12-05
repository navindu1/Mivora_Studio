// Link Hub data helpers — shared by the public /links page and the admin API.
const { pool } = require("../config/db");
const defaults = require("../config/links");

let seedPromise = null;

// Creates the hub row + starter links the very first time only.
function ensureHub() {
  if (!seedPromise) {
    seedPromise = (async () => {
      const ins = await pool.query(
        `INSERT INTO hub_settings (id, title, tagline, bio, footer)
         VALUES (1, $1, $2, $3, $4) ON CONFLICT (id) DO NOTHING RETURNING id`,
        [defaults.name, defaults.tagline, defaults.bio, defaults.footer]
      );
      if (ins.rows.length) {
        let i = 0;
        for (const l of defaults.links) {
          await pool.query(
            `INSERT INTO hub_links (label, sub, url, icon, featured, sort_order) VALUES ($1,$2,$3,$4,$5,$6)`,
            [l.label, l.sub || "", l.url, l.icon || "link", !!l.featured, i++]
          );
        }
      }
    })().catch((e) => { seedPromise = null; throw e; });
  }
  return seedPromise;
}

async function loadHub({ onlyActive }) {
  await ensureHub();
  const [s, l] = await Promise.all([
    pool.query("SELECT * FROM hub_settings WHERE id = 1"),
    pool.query(`SELECT * FROM hub_links ${onlyActive ? "WHERE active = TRUE" : ""} ORDER BY sort_order ASC, id ASC`),
  ]);
  return { settings: s.rows[0], links: l.rows };
}

// Only allow safe link targets (blocks javascript:, data: etc.)
function cleanUrl(raw) {
  let u = String(raw || "").trim();
  if (!u) return "";
  if (u.startsWith("/") && !u.startsWith("//")) return u;
  if (/^(https?:|tel:|mailto:|sms:)/i.test(u)) return u;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return ""; // some other scheme → reject
  return "https://" + u.replace(/^\/+/, "");
}

module.exports = { ensureHub, loadHub, cleanUrl };
