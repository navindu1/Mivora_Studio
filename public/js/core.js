// Mivora Studio v5.1 - Core Helpers, Color/Size Engine & Smart WhatsApp Messaging

const SZ = ["XS", "S", "M", "L", "XL", "XXL"];
const CH = ["WhatsApp", "Instagram", "TikTok", "Facebook", "Website"];
const ST = ["New", "Confirmed", "Packed", "Dispatched", "Delivered", "Returned", "Cancelled"];
const EC = [
  "Social Media Ads",
  "Packaging & Labels",
  "Courier Charges",
  "Photoshoot/Models",
  "Fabric/Production",
  "Misc",
];

const COLOR_LIST = [
  ["Black", "#171717"], ["Ivory", "#f5efe0"], ["White", "#ffffff"], ["Off White", "#f7f4eb"],
  ["Cream", "#f3e6d3"], ["Beige", "#d8c3a5"], ["Nude", "#d9b39c"], ["Champagne", "#e8d5b7"],
  ["Burgundy", "#6A040F"], ["Wine", "#5c0a1b"], ["Maroon", "#7a1420"], ["Crimson", "#a4161a"],
  ["Red", "#c62828"], ["Coral", "#e56b6f"], ["Blush", "#eab8c4"], ["Pink", "#e88da6"],
  ["Rose", "#d46a82"], ["Dusty Pink", "#c98b96"], ["Peach", "#f3b094"], ["Rust", "#b24c2a"],
  ["Terracotta", "#c46244"], ["Orange", "#e07a32"], ["Mustard", "#c8962e"], ["Yellow", "#e5c14b"],
  ["Gold", "#c9a455"], ["Olive", "#636b3c"], ["Sage", "#8fa18a"], ["Mint", "#9fd4be"],
  ["Emerald", "#1f7a4d"], ["Green", "#2e6f40"], ["Forest Green", "#1d4732"], ["Teal", "#1d6f72"],
  ["Sky Blue", "#8ec5e8"], ["Baby Blue", "#b6d8f2"], ["Blue", "#2b5aa6"], ["Royal Blue", "#23479c"],
  ["Navy", "#1b2a4a"], ["Denim", "#3b5984"], ["Lavender", "#b59cd6"], ["Lilac", "#c8a9de"],
  ["Purple", "#6b3fa0"], ["Plum", "#5b2448"], ["Brown", "#6b442a"], ["Chocolate", "#4e2e1e"],
  ["Mocha", "#83624d"], ["Camel", "#b88a58"], ["Tan", "#c49a6c"], ["Khaki", "#b8aa82"],
  ["Grey", "#888888"], ["Gray", "#888888"], ["Light Grey", "#c7c7c7"], ["Charcoal", "#3a3a3d"],
  ["Silver", "#bfc4cc"],
];

const CL = Object.fromEntries(COLOR_LIST);
const CL_LOWER = Object.fromEntries(COLOR_LIST.map(([k, v]) => [k.toLowerCase(), v]));

function colHex(name) {
  const raw = String(name || "").trim();
  if (!raw) return "#888888";
  const key = raw.toLowerCase();
  if (CL_LOWER[key]) return CL_LOWER[key];
  if (typeof CSS !== "undefined" && CSS.supports && CSS.supports("color", raw)) return raw;
  return "#888888";
}

function pSizes(p) {
  return p && Array.isArray(p.sizes) && p.sizes.length ? p.sizes : SZ;
}

function fmtColor(name) {
  return String(name || "")
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

const STD_SIZE_ORD = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"];
function formatSizeRange(sizes) {
  if (!Array.isArray(sizes) || !sizes.length) return "";
  if (sizes.length <= 4) return sizes.join(" · ");
  const idxs = sizes.map((s) => STD_SIZE_ORD.indexOf(String(s).toUpperCase()));
  const contiguous = idxs.every((i) => i >= 0) && idxs.every((v, k) => k === 0 || v === idxs[k - 1] + 1);
  return contiguous ? `${sizes[0]}–${sizes[sizes.length - 1]} (${sizes.length})` : `${sizes[0]}–${sizes[sizes.length - 1]} · ${sizes.length}`;
}

function brokenSizes(p) {
  const sizes = pSizes(p);
  const cols = p.cols || [];
  if (sizes.length < 3 || tot(p) <= 0) return [];
  return sizes.filter((s) => cols.reduce((sum, c) => sum + (p.v[`${c}|${s}`] || 0), 0) === 0);
}

function pColorImgs(p, color) {
  if (!p) return [];
  const map = p.imgs && typeof p.imgs === "object" ? p.imgs : {};
  if (Array.isArray(map[color])) return map[color].filter(Boolean);
  const target = String(color || "").toLowerCase();
  const hitKey = Object.keys(map).find((k) => k.toLowerCase() === target);
  return hitKey && Array.isArray(map[hitKey]) ? map[hitKey].filter(Boolean) : [];
}

function pSlides(p) {
  if (!p) return [];
  const out = [];
  const seen = new Set();
  const cols = p.cols || [];
  cols.forEach((c) => {
    pColorImgs(p, c).forEach((url) => {
      if (!seen.has(url)) {
        seen.add(url);
        out.push({ color: c, url });
      }
    });
  });
  if (p.img && !seen.has(p.img)) {
    out.unshift({ color: cols[0] || "", url: p.img });
  }
  return out;
}

const EVC = {
  Drop: "#6A040F",
  Restock: "#1f7a4d",
  Photoshoot: "#8a5a14",
  "Ad launch": "#a81d31",
};

const PG = [
  { id: "dash", label: "Overview",  href: "/" },
  { id: "inv",  label: "Inventory", href: "/inventory" },
  { id: "ord",  label: "Orders",    href: "/orders" },
  { id: "fin",  label: "Finance",   href: "/finance",  adminOnly: true },
  { id: "cus",  label: "Customers", href: "/customers" },
  { id: "sup",  label: "Suppliers", href: "/suppliers" },
  { id: "pln",  label: "Planner",   href: "/planner" },
  { id: "ana",  label: "Analytics", href: "/analytics" },
  { id: "set",  label: "Settings",  href: "/settings", adminOnly: true },
];

const IC = {
  dash: '<path d="M3 13h8V3H3zM13 21h8v-6h-8zM13 11h8V3h-8zM3 21h8v-6H3z"/>',
  inv:  '<path d="M8 3 3 6l2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
  ord:  '<path d="M5 8h14l-1 13H6zM9 8a3 3 0 0 1 6 0"/>',
  fin:  '<path d="M3 17l5-5 4 4 8-9M15 7h5v5"/>',
  cus:  '<circle cx="9" cy="8" r="3.5"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 4a3.5 3.5 0 0 1 0 7M22 21c0-3-2-5-4-5.5"/>',
  sup:  '<path d="M2 6h12v10H2zM14 10h4l3 3v3h-7z"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  pln:  '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  ana:  '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  set:  '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
};

const THEME_ICONS = {
  warm:     { tip: "Theme: Warm (Click for Dusk)",  svg: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>' },
  dusk:     { tip: "Theme: Dusk (Click for Night)", svg: '<path d="M12 3v3M5.6 5.6l2.1 2.1M18.4 5.6l-2.1 2.1M3 16h18M7 16a5 5 0 0 1 10 0M6 20h12"/>' },
  midnight: { tip: "Theme: Night (Click for Warm)", svg: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>' },
};

const $ = (s) => document.querySelector(s);
const E = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ico = (k) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dd = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const TD = dd(0);

// Hydrate user immediately from server-injected window.__USER__
const BOOT_USER = window.__USER__ || { name: "", email: "", role: "staff" };

let S = {
  user: BOOT_USER,
  cur: "LKR",
  shop: { name: "Mivora", phone: "", addr: "", bank: "", note: "" },
  P: [], O: [], X: [], log: [], sup: [], B: [], ev: [], notes: {}, users: [],
};
let cachedRaw = "";
let hasCache = false;
try {
  const raw = sessionStorage.getItem("mv_cache");
  if (raw) {
    S = JSON.parse(raw);
    S.user = BOOT_USER;
    cachedRaw = raw;
    hasCache = true;
  }
} catch (e) {}

let PREF = {
  wp: matchMedia("(prefers-color-scheme:dark)").matches ? "midnight" : "warm",
  nv: false,
};
try { PREF = Object.assign(PREF, JSON.parse(localStorage.getItem("mv2")) || {}); } catch (e) {}
const savePref = () => { try { localStorage.setItem("mv2", JSON.stringify(PREF)); } catch (e) {} };

let AN = 1;
let toastTimer = null;
let splashActive = false;
let dlgCleanup = null;
let pageRenderer = () => "";
let pageAfterRender = null;

function sync(text) {
  const el = $("#sy");
  if (el) el.textContent = text;
}

function toast(msg, type = "ok") {
  const el = $("#toast");
  if (!el) return;
  el.textContent = msg;
  el.className = `g on ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("on"), 2600);
}

/* ==================== CUSTOM LIQUID GLASS DIALOGS ==================== */

function dlgIconSvg(type) {
  if (type === "er") return '<circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/>';
  if (type === "ok") return '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>';
  if (type === "wn") return '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>';
  return '<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>';
}

function closeDlg() {
  const el = $("#dlg");
  if (el) {
    el.classList.remove("on");
    el.innerHTML = "";
  }
  if (dlgCleanup) {
    const fn = dlgCleanup;
    dlgCleanup = null;
    fn();
  }
}

function showAlert(message, opts = {}) {
  return new Promise((resolve) => {
    const { title = "Mivora Studio", type = "wn", okText = "Got it", actionText = "", onAction = null } = opts;
    const el = $("#dlg");
    if (!el) return resolve();

    el.innerHTML =
      `<div class="g dlg-box">` +
      `<div class="dlg-top">` +
      `<div class="dlg-ico ${type}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${dlgIconSvg(type)}</svg></div>` +
      `<div style="flex:1;min-width:0"><h3 class="dlg-title">${E(title)}</h3><p class="dlg-msg">${E(message)}</p></div>` +
      `</div>` +
      `<div class="dlg-acts">` +
      (actionText ? `<button type="button" class="btn" id="dlgActBtn">${E(actionText)}</button>` : "") +
      `<button type="button" class="btn ${actionText ? "s" : ""}" id="dlgOkBtn">${E(okText)}</button>` +
      `</div></div>`;

    el.classList.add("on");

    const finish = (runAction) => {
      dlgCleanup = null;
      el.classList.remove("on");
      el.innerHTML = "";
      if (runAction && typeof onAction === "function") onAction();
      resolve();
    };

    dlgCleanup = () => resolve();
    el.onclick = (e) => { if (e.target === el) finish(false); };
    $("#dlgOkBtn").onclick = () => finish(false);
    if ($("#dlgActBtn")) $("#dlgActBtn").onclick = () => finish(true);
    ($("#dlgActBtn") || $("#dlgOkBtn")).focus();
  });
}

function showConfirm(message, opts = {}) {
  return new Promise((resolve) => {
    const { title = "Please Confirm", confirmText = "Confirm", cancelText = "Cancel", danger = false } = opts;
    const el = $("#dlg");
    if (!el) return resolve(false);

    const iconType = danger ? "er" : "wn";
    el.innerHTML =
      `<div class="g dlg-box">` +
      `<div class="dlg-top">` +
      `<div class="dlg-ico ${iconType}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${dlgIconSvg(iconType)}</svg></div>` +
      `<div style="flex:1;min-width:0"><h3 class="dlg-title">${E(title)}</h3><p class="dlg-msg">${E(message)}</p></div>` +
      `</div>` +
      `<div class="dlg-acts">` +
      `<button type="button" class="btn s" id="dlgCancelBtn">${E(cancelText)}</button>` +
      `<button type="button" class="btn ${danger ? "danger" : ""}" id="dlgYesBtn">${E(confirmText)}</button>` +
      `</div></div>`;

    el.classList.add("on");

    const finish = (val) => {
      dlgCleanup = null;
      el.classList.remove("on");
      el.innerHTML = "";
      resolve(val);
    };

    dlgCleanup = () => resolve(false);
    el.onclick = (e) => { if (e.target === el) finish(false); };
    $("#dlgCancelBtn").onclick = () => finish(false);
    $("#dlgYesBtn").onclick = () => finish(true);
    $("#dlgYesBtn").focus();
  });
}

/* ==================== SKELETON & API ==================== */

function renderSkeleton() {
  const view = $("#view");
  if (!view) return;
  view.className = "sk-wrap";
  view.innerHTML =
    `<div class="grid k4">${[1, 2, 3, 4].map(() => `<div class="g card"><div class="sk-line" style="height:12px;width:45%;margin-bottom:12px"></div><div class="sk-line" style="height:26px;width:70%"></div></div>`).join("")}</div>` +
    `<div class="g card"><div class="sk-line" style="height:16px;width:28%;margin-bottom:16px"></div><div class="grid c2e"><div class="sk-box" style="height:130px"></div><div class="sk-box" style="height:130px"></div></div></div>`;
}

async function apiCall(url, options = {}) {
  const isForm = options.body instanceof FormData;
  const headers = isForm
    ? { "x-requested-with": "XMLHttpRequest" }
    : { "content-type": "application/json", "x-requested-with": "XMLHttpRequest" };
  const res = await fetch(url, { ...options, headers: { ...headers, ...(options.headers || {}) } });
  if (res.status === 401) {
    sessionStorage.removeItem("mv_cache");
    sessionStorage.removeItem("mv_admin_summary_cache_v1");
    window.location.href = "/login";
    throw new Error("Unauthorized");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

async function refreshData(silent = false) {
  if (!silent) sync("Syncing…");
  try {
    const data = await apiCall("/api/bootstrap");
    if (!data.cur) data.cur = "LKR";
    const freshRaw = JSON.stringify(data);
    const changed = freshRaw !== cachedRaw;

    S = data;
    cachedRaw = freshRaw;
    hasCache = true;
    try { sessionStorage.setItem("mv_cache", freshRaw); } catch (e) {}

    sync("");
    window.dispatchEvent(new CustomEvent("mivora:data-changed"));

    if (!splashActive && (!silent || changed)) {
      if (silent) AN = 0;
      draw();
    }
  } catch (err) {
    sync("Offline");
    console.error(err);
  }
}

/* ==================== BUSINESS HELPERS ==================== */

const isAdmin = () => S.user && S.user.role === "admin";
const fm = (n) => (S.cur || "LKR") + " " + Math.round(n || 0).toLocaleString("en-US");
const pr = (id) => S.P.find((p) => p.id == id) || { name: "Deleted Item", price: 0, cost: 0, cols: [], v: {} };
const tot = (p) => Object.values(p.v || {}).reduce((a, b) => a + b, 0);
const pst = (p) => { const t = tot(p); return t <= 0 ? ["Out of Stock", "er"] : t <= p.thr ? ["Low Stock", "wn"] : ["In Stock", "ok"]; };
const ot = (o) => o.items.reduce((a, i) => a + (i.pr ?? pr(i.p).price) * i.q, 0) + (o.ship || 0) - (o.disc || 0);
const oc = (o) => o.items.reduce((a, i) => a + (i.co ?? pr(i.p).cost) * i.q, 0);
const pay = (o) => o.pay !== "COD" ? "Paid" : o.set ? "Settled" : o.st === 4 ? "COD due" : o.st === 3 ? "With courier" : "Pending";
const cod = (o) => o.pay === "COD" && o.st >= 3 && o.st <= 4 && !o.set;
const low = () => S.P.filter((p) => !p.arch && pst(p)[1] !== "ok");
const sh = () => S.shop || { name: "Mivora", phone: "", addr: "", bank: "", note: "" };

function fin() {
  const a = S.O.filter((o) => o.st < 5);
  const rev = a.reduce((s, o) => s + ot(o), 0);
  const cogs = a.reduce((s, o) => s + oc(o), 0);
  const ex = {};
  EC.forEach((c) => { ex[c] = S.X.filter((x) => x.cat === c).reduce((s, x) => s + x.amt, 0); });
  const oth = ex["Photoshoot/Models"] + ex["Fabric/Production"] + ex.Misc;
  const net = rev - cogs - ex["Social Media Ads"] - ex["Packaging & Labels"] - ex["Courier Charges"] - oth;
  return { rev, cogs, ex, oth, net, m: rev ? (net / rev) * 100 : 0 };
}

function normPhone(x) {
  let d = String(x || "").replace(/\D/g, "");
  if (d.startsWith("0094")) d = "0" + d.slice(4);
  else if (d.startsWith("94") && d.length === 11) d = "0" + d.slice(2);
  else if (d.length === 9 && d.startsWith("7")) d = "0" + d;
  return d || String(x || "").trim();
}

function cl() {
  const m = {};
  S.O.forEach((o) => {
    const key = normPhone(o.phone || o.wa);
    if (!m[key]) {
      m[key] = {
        n: o.cust,
        ph: key,
        wa: o.wa || o.phone,
        addr: o.addr || "",
        city: (o.addr || "").split(",")[0] || "—",
        o: [],
      };
    } else {
      m[key].n = o.cust || m[key].n;
      if (o.wa) m[key].wa = o.wa;
      if (o.addr) {
        m[key].addr = o.addr;
        m[key].city = o.addr.split(",")[0] || m[key].city;
      }
    }
    m[key].o.push(o);
  });
  return Object.values(m)
    .map((c) => {
      const ok = c.o.filter((o) => o.st < 5);
      c.ltv = ok.reduce((s, o) => s + ot(o), 0);
      c.rr = c.o.filter((o) => o.st === 5).length / Math.max(c.o.length, 1);
      c.vip = c.o.length >= 3 || c.ltv >= 20000;
      c.risk = c.rr >= 0.25;
      return c;
    })
    .sort((a, b) => b.ltv - a.ltv);
}

function waN(x) {
  let d = String(x || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = "94" + d.slice(1);
  else if (d.length === 9) d = "94" + d;
  return d.length >= 11 ? d : "";
}

function getTrackLink(code) {
  return `${window.location.origin}/track?code=${encodeURIComponent(code)}`;
}

/* ==================== SMART 1ST-TIME INVOICE → SUBSEQUENT TEXT TRACKER ==================== */

const INV_SENT_KEY = "mv_inv_sent_v1";

function getInvoiceSentMap() {
  try {
    const raw = localStorage.getItem(INV_SENT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function isInvoiceSent(code) {
  if (!code) return false;
  return Boolean(getInvoiceSentMap()[code]);
}

// True only when the order still needs its 1st-time Invoice (New/Confirmed & not marked sent)
function needsInitialInvoice(o) {
  if (!o) return false;
  if (o.st >= 2) return false;
  return !isInvoiceSent(o.id);
}

function markInvoiceSent(code) {
  if (!code) return;
  try {
    const map = getInvoiceSentMap();
    map[code] = Date.now();
    const keys = Object.keys(map);
    if (keys.length > 500) {
      keys.sort((a, b) => map[a] - map[b]).slice(0, keys.length - 500).forEach((k) => delete map[k]);
    }
    localStorage.setItem(INV_SENT_KEY, JSON.stringify(map));
  } catch {}
}

function buildInvoiceCaptionText(o) {
  const brand = (sh().name || "Mivora").trim();
  const trackUrl = getTrackLink(o.id);
  const totalStr = fm(ot(o));
  const bkStr = bankText();
  const bankBlock =
    o.pay === "Bank Transfer" && bkStr
      ? `\n\n*Bank Transfer Details*\n${bkStr.replace(/ \| /g, "\n")}`
      : "";
  return (
    `Hi ${o.cust}, thank you for your *${brand}* order!\n\n` +
    `*Order ID:* ${o.id}\n` +
    `*Total:* ${totalStr}${o.pay === "COD" ? " (Cash on Delivery)" : ` (${o.pay})`}` +
    bankBlock +
    `\n\nTrack your order:\n${trackUrl}`
  );
}

function buildStatusWhatsAppText(o, statusIndex) {
  const brand = (sh().name || "Mivora").trim();
  const brandUpper = brand.toUpperCase();
  const itemsLines = o.items
    .map((i) => `• ${i.q}× ${i.name || pr(i.p).name} (${i.s} · ${i.c})`)
    .join("\n");
  const trackUrl = getTrackLink(o.id);
  const totalStr = fm(ot(o));
  const payLine = o.pay === "COD" ? `${totalStr} (Cash on Delivery)` : `${totalStr} (${o.pay})`;
  const bkStr = bankText();
  const bankBlock =
    o.pay === "Bank Transfer" && bkStr
      ? `\n\n*Bank Transfer Details*\n${bkStr.replace(/ \| /g, "\n")}`
      : "";

  const messages = {
    0:
      `*${brandUpper}*\n` +
      `Order Received\n\n` +
      `Hi ${o.cust},\n` +
      `Thank you for your order with ${brand}! We have received your order details.\n\n` +
      `*Order ID:* ${o.id}\n` +
      `*Items:*\n${itemsLines}\n\n` +
      `*Total:* ${payLine}${bankBlock}\n\n` +
      `Track your order:\n${trackUrl}\n\n` +
      `Warm regards,\n${brand}`,

    1:
      `*${brandUpper}*\n` +
      `Order Confirmed\n\n` +
      `Hi ${o.cust},\n` +
      `Your ${brand} order is *Confirmed* and now being prepared.\n\n` +
      `*Order ID:* ${o.id}\n` +
      `*Items:*\n${itemsLines}\n\n` +
      `*Total:* ${payLine}${bankBlock}\n\n` +
      `Track your order:\n${trackUrl}\n\n` +
      `Warm regards,\n${brand}`,

    2:
      `*${brandUpper}*\n` +
      `Order Packed & Ready\n\n` +
      `Hi ${o.cust},\n` +
      `Your order *${o.id}* is *Packed* and ready for courier handover (*${o.courier}*).\n\n` +
      `*Items:*\n${itemsLines}` +
      (o.trk ? `\n*Tracking No:* ${o.trk}` : "") +
      `\n\nTrack your order:\n${trackUrl}\n\n` +
      `Warm regards,\n${brand}`,

    3:
      `*${brandUpper}*\n` +
      `Order Dispatched\n\n` +
      `Hi ${o.cust},\n` +
      `Great news! Your order *${o.id}* has been *Dispatched* via *${o.courier}*.\n\n` +
      `*Tracking No:* ${o.trk || "Pending update"}\n` +
      (o.pay === "COD"
        ? `*Amount Due (COD):* ${totalStr}`
        : `*Payment:* Prepaid (${o.pay}) — No balance due`) +
      `\n\nTrack live status:\n${trackUrl}\n\n` +
      `Warm regards,\n${brand}`,

    4:
      `*${brandUpper}*\n` +
      `Order Delivered\n\n` +
      `Hi ${o.cust},\n` +
      `Your order *${o.id}* has been *Delivered*! We hope you love your new ${brand} pieces.\n\n` +
      `If you need any assistance with sizing or care, just reply to this message.\n\n` +
      `Thank you for choosing ${brand}.`,
  };
  return messages[statusIndex] || "";
}

function buildStatusWhatsAppUrl(o, statusIndex) {
  const ph = waN(o.wa || o.phone);
  if (!ph) return "";
  const st = statusIndex == null ? o.st : statusIndex;
  const msg = buildStatusWhatsAppText(o, st);
  if (!msg) return "";
  return `https://wa.me/${ph}?text=${encodeURIComponent(msg)}`;
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Auto scale-down & compress any large PC/iPhone photo before uploading (e.g. 12MB -> ~180KB)
async function compressImage(file, maxDim = 1400, quality = 0.82) {
  if (!file) return file;
  const type = String(file.type || "").toLowerCase();
  if (type === "image/gif" && file.size < 2 * 1024 * 1024) return file;

  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (!w || !h) {
          URL.revokeObjectURL(url);
          return resolve(file);
        }
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(url);
            if (!blob) return resolve(file);
            if (blob.size >= file.size && /^image\/(jpeg|png|webp)$/.test(type) && file.size < 800 * 1024) {
              return resolve(file);
            }
            const baseName = (file.name || "mivora-photo").replace(/\.[^.]+$/, "");
            resolve(new File([blob], `${baseName}.jpg`, { type: "image/jpeg", lastModified: Date.now() }));
          },
          "image/jpeg",
          quality
        );
      } catch {
        URL.revokeObjectURL(url);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

const qv = () => ($("#q") ? $("#q").value.trim().toLowerCase() : "");
const kpi = (l, val, c = "", sub = "") =>
  `<div class="g card kpi"><small>${l}</small><div class="${c}">${val}</div>${sub ? `<div class="sub">${sub}</div>` : ""}</div>`;

function lbl() {
  document.querySelectorAll("table").forEach((t) => {
    if (!t.rows[0]) return;
    const h = [...t.rows[0].cells].map((c) => c.textContent);
    [...t.rows].slice(1).forEach((r) => [...r.cells].forEach((c, i) => (c.dataset.l = h[i] || "")));
  });
}

function cnt() {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelectorAll(".kpi div:not(.sub)").forEach((el) => {
    const t = el.textContent;
    const m = t.match(/[\d,]+(\.\d+)?/);
    if (!m) return;
    const raw = m[0];
    const dec = raw.includes(".") ? raw.split(".")[1].length : 0;
    const target = parseFloat(raw.replace(/,/g, ""));
    if (!target) return;
    const start = performance.now();
    (function step(now) {
      const p = Math.min(1, (now - start) / 650);
      const ease = 1 - Math.pow(1 - p, 3);
      const val = target * ease;
      const formatted = dec ? val.toFixed(dec) : Math.round(val).toLocaleString("en-US");
      el.textContent = t.replace(raw, formatted);
      if (p < 1) requestAnimationFrame(step);
    })(start);
  });
}

/* ==================== UI CONTROLS (SIDEBAR, THEME, PROFILE) ==================== */

function tgNav() {
  PREF.nv = !PREF.nv;
  document.documentElement.classList.toggle("nh", !!PREF.nv);
  savePref();
}

function tgProfile(e) {
  if (e) e.stopPropagation();
  const wrap = $("#profWrap");
  if (wrap) wrap.classList.toggle("open");
}

function updateThemeControls() {
  document.documentElement.dataset.wp = PREF.wp;
  document.querySelectorAll("#wp span, #wpTop span").forEach((s) => {
    s.className = s.dataset.w === PREF.wp ? "on" : "";
  });
  const btn = $("#themeCycleBtn");
  if (btn) {
    const info = THEME_ICONS[PREF.wp] || THEME_ICONS.warm;
    btn.dataset.tip = info.tip;
    btn.innerHTML = `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${info.svg}</svg>`;
  }
}

function setTheme(w) {
  PREF.wp = w;
  savePref();
  updateThemeControls();
}

function cycleTheme() {
  const order = ["warm", "dusk", "midnight"];
  const next = order[(order.indexOf(PREF.wp) + 1) % order.length];
  setTheme(next);
}

async function logout() {
  await fetch("/api/auth/logout", { method: "POST", headers: { "x-requested-with": "XMLHttpRequest" } });
  sessionStorage.removeItem("mv_loaded");
  sessionStorage.removeItem("mv_cache");
  sessionStorage.removeItem("mv_admin_summary_cache_v1");
  window.location.href = "/login";
}

function renderChrome() {
  const activePage = document.body.dataset.page;
  document.documentElement.classList.toggle("nh", !!PREF.nv);
  updateThemeControls();

  if (S.user && S.user.name) {
    const initials = S.user.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
    if ($("#profAv")) $("#profAv").textContent = initials;
    if ($("#profAvLg")) $("#profAvLg").textContent = initials;
    if ($("#profName")) $("#profName").textContent = S.user.name;
    if ($("#profRole")) $("#profRole").textContent = S.user.role;
    if ($("#profMenuName")) $("#profMenuName").textContent = S.user.name;
    if ($("#profMenuEmail")) $("#profMenuEmail").textContent = S.user.email || "";
    if ($("#profMenuRole")) {
      $("#profMenuRole").textContent = S.user.role;
      $("#profMenuRole").className = `pill ${isAdmin() ? "ok" : ""}`;
    }
    if ($("#profSetLink")) $("#profSetLink").style.display = isAdmin() ? "flex" : "none";
  }

  const visiblePages = PG.filter((p) => !p.adminOnly || isAdmin());
  const navHtml = visiblePages
    .map((p) => `<a href="${p.href}" class="${p.id === activePage ? "on" : ""}" data-tip="${p.label}"><i>${ico(p.id)}</i><span>${p.label}</span></a>`)
    .join("");

  if ($("#nav")) $("#nav").innerHTML = navHtml;
  if ($("#bn")) $("#bn").innerHTML = navHtml;
  if ($("#bi")) $("#bi").innerHTML = ico("bell");

  const lowCount = low().length;
  if ($("#nb")) {
    $("#nb").textContent = lowCount || "";
    $("#nb").style.display = lowCount ? "" : "none";
  }
}

function draw() {
  renderChrome();
  const animate = AN;
  AN = 0;

  const view = $("#view");
  if (!view) return;
  view.className = "";
  view.innerHTML = pageRenderer();

  if (window.MVMotion) {
    MVMotion.applyStaggers(view);
    MVMotion.observeReveals(view);
  }

  if (animate) {
    void view.offsetWidth;
    view.className = "an";
  }

  if (typeof pageAfterRender === "function") pageAfterRender();
  if (window.MVMotion) {
    requestAnimationFrame(() => MVMotion.syncTabGliders(view));
    if (animate) MVMotion.animateCounters(view);
  } else if (animate) {
    cnt();
  }
  lbl();
}

function initPage(renderFn, afterRenderFn) {
  pageRenderer = renderFn;
  pageAfterRender = afterRenderFn || null;

  const params = new URLSearchParams(window.location.search);
  if (params.get("q") && $("#q")) $("#q").value = params.get("q");

  ["#wp", "#wpTop"].forEach((sel) => {
    const el = $(sel);
    if (el) el.onclick = (e) => { if (e.target.dataset.w) setTheme(e.target.dataset.w); };
  });

  if ($("#q")) {
    const activePage = document.body.dataset.page;
    let searchTimer = null;
    $("#q").oninput = () => {
      if (!["inv", "ord", "cus"].includes(activePage)) return;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => draw(), 140);
    };
    $("#q").onkeydown = (e) => {
      if (e.key === "Enter" && !["inv", "ord", "cus"].includes(activePage)) {
        window.location.href = "/inventory?q=" + encodeURIComponent($("#q").value);
      }
    };
  }

  document.addEventListener("click", (e) => {
    const wrap = $("#profWrap");
    if (wrap && !wrap.contains(e.target)) wrap.classList.remove("open");
  });

  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if ($("#q")) $("#q").focus(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") { e.preventDefault(); tgNav(); }
    if (e.key === "Escape") {
      if ($("#dlg") && $("#dlg").classList.contains("on")) return closeDlg();
      if (typeof cm === "function") cm();
      if ($("#dr")) {
        if (window.MVMotion) MVMotion.toggleDrawer($("#dr"), false);
        else $("#dr").classList.remove("on");
      }
      if ($("#profWrap")) $("#profWrap").classList.remove("open");
    }
  });

  const ld = $("#ld");
  const isFirstBoot = !sessionStorage.getItem("mv_loaded");
  if (ld && isFirstBoot) {
    splashActive = true;
    document.documentElement.classList.add("mv-booting");
    sessionStorage.setItem("mv_loaded", "1");
    const minSplash = new Promise((r) => setTimeout(r, 1150));
    Promise.all([refreshData(false), minSplash]).finally(() => {
      splashActive = false;
      AN = 1;
      if (hasCache) draw();
      else renderChrome();
      document.documentElement.classList.remove("mv-booting");
      requestAnimationFrame(() => {
        ld.classList.add("out");
        setTimeout(() => ld.remove(), 650);
      });
    });
  } else {
    document.documentElement.classList.remove("mv-booting");
    if (ld) ld.remove();
    if (hasCache) {
      AN = 1;
      draw();
      refreshData(true);
    } else {
      renderChrome();
      renderSkeleton();
      refreshData(false);
    }
  }
}

// Global Password Show/Hide Eye Toggle
const EYE_OPEN_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF_SVG  = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-6.5 0-10-7-10-7a21.8 21.8 0 0 1 5.06-5.94M9.9 4.24A10.94 10.94 0 0 1 12 4c6.5 0 10 7 10 7a21.8 21.8 0 0 1-3.17 4.49M1 1l22 22"/></svg>';

function tgPw(btn) {
  const inp = btn.parentElement.querySelector("input");
  if (!inp) return;
  const show = inp.type === "password";
  inp.type = show ? "text" : "password";
  btn.innerHTML = show ? EYE_OFF_SVG : EYE_OPEN_SVG;
}

function bankText() {
  const s = sh();
  const parts = [];
  if (s.bank_name) parts.push(`Bank: ${s.bank_name}`);
  if (s.bank_branch) parts.push(`Branch: ${s.bank_branch}`);
  if (s.bank_acc_name) parts.push(`Acc Name: ${s.bank_acc_name}`);
  if (s.bank_acc_no) parts.push(`Acc No: ${s.bank_acc_no}`);
  if (parts.length) return parts.join(" | ");
  return s.bank || "";
}

function bankHtml() {
  const s = sh();
  if (s.bank_name || s.bank_acc_no || s.bank_acc_name || s.bank_branch) {
    return (
      `<div style="margin-top:10px;padding:10px 12px;background:#f7f3ee;border:1px solid #e2d7cb;border-radius:10px;text-align:left;font-size:12.5px;line-height:1.55">` +
      `<div style="font-size:10px;font-weight:700;letter-spacing:.08em;color:#6A040F;margin-bottom:3px">BANK TRANSFER DETAILS</div>` +
      (s.bank_name ? `<div><b>Bank:</b> ${E(s.bank_name)}</div>` : "") +
      (s.bank_branch ? `<div><b>Branch:</b> ${E(s.bank_branch)}</div>` : "") +
      (s.bank_acc_name ? `<div><b>Account Name:</b> ${E(s.bank_acc_name)}</div>` : "") +
      (s.bank_acc_no ? `<div><b>Account Number:</b> ${E(s.bank_acc_no)}</div>` : "") +
      `</div>`
    );
  }
  return s.bank ? `<div style="margin-top:6px;font-size:12px">Bank: ${E(s.bank)}</div>` : "";
}

/* ==================== GLOBAL FLOATING CUSTOM DROPDOWNS ==================== */
let MV_ACTIVE_SEL = null;

function ensureDropPortal() {
  let portal = document.getElementById("mvDropPortal");
  if (!portal) {
    portal = document.createElement("div");
    portal.id = "mvDropPortal";
    portal.setAttribute("role", "listbox");
    document.body.appendChild(portal);
  }
  return portal;
}

function closeSelectMenu() {
  const portal = document.getElementById("mvDropPortal");
  if (portal) portal.classList.remove("on");
  if (MV_ACTIVE_SEL && MV_ACTIVE_SEL._mvBtn) {
    MV_ACTIVE_SEL._mvBtn.classList.remove("open");
    MV_ACTIVE_SEL._mvBtn.setAttribute("aria-expanded", "false");
  }
  MV_ACTIVE_SEL = null;
}

function updateSelectBtn(sel) {
  if (!sel || !sel._mvBtn) return;
  const opt = sel.options[sel.selectedIndex] || sel.options[0];
  const lbl = sel._mvBtn.querySelector(".mv-sel-lbl");
  if (lbl) lbl.textContent = opt ? opt.textContent : "Select…";
  sel._mvBtn.disabled = sel.disabled;
}

function openSelectMenu(sel, btn) {
  if (MV_ACTIVE_SEL === sel) {
    closeSelectMenu();
    return;
  }
  closeSelectMenu();

  const portal = ensureDropPortal();
  portal.innerHTML = "";
  const opts = [...sel.options];

  opts.forEach((o) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "mv-drop-item" + (o.value === sel.value ? " on" : "");
    item.innerHTML =
      `<span>${E(o.textContent)}</span>` +
      `<svg class="mv-drop-chk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
    item.onclick = (ev) => {
      ev.stopPropagation();
      const changed = sel.value !== o.value;
      sel.value = o.value;
      updateSelectBtn(sel);
      closeSelectMenu();
      if (changed) sel.dispatchEvent(new Event("change", { bubbles: true }));
    };
    portal.appendChild(item);
  });

  btn.classList.add("open");
  btn.setAttribute("aria-expanded", "true");
  MV_ACTIVE_SEL = sel;

  portal.style.visibility = "hidden";
  portal.classList.add("on");

  const r = btn.getBoundingClientRect();
  const minW = Math.max(r.width, 168);
  portal.style.minWidth = minW + "px";
  portal.style.maxWidth = Math.min(window.innerWidth - 20, 320) + "px";

  const pr = portal.getBoundingClientRect();
  let top = r.bottom + 7;
  if (top + pr.height > window.innerHeight - 10 && r.top > pr.height + 16) {
    top = r.top - pr.height - 7;
  }
  let left = r.left;
  if (left + pr.width > window.innerWidth - 10) {
    left = window.innerWidth - pr.width - 10;
  }
  left = Math.max(10, left);

  portal.style.top = top + "px";
  portal.style.left = left + "px";
  portal.style.visibility = "visible";
}

function enhanceSelect(sel) {
  if (!sel || sel.dataset.mvSel === "1" || sel.multiple || sel.size > 1) return;
  sel.dataset.mvSel = "1";
  sel.classList.add("mv-sel-native");

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "mv-sel-btn";
  btn.setAttribute("aria-haspopup", "listbox");
  btn.setAttribute("aria-expanded", "false");
  btn.innerHTML =
    `<span class="mv-sel-lbl"></span>` +
    `<svg class="mv-sel-chev" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>`;

  btn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    openSelectMenu(sel, btn);
  });

  sel._mvBtn = btn;
  sel.insertAdjacentElement("afterend", btn);
  sel.addEventListener("change", () => updateSelectBtn(sel));
  updateSelectBtn(sel);
}

function syncSelects() {
  document.querySelectorAll("select:not([data-mv-sel])").forEach(enhanceSelect);
  document.querySelectorAll("select[data-mv-sel='1']").forEach(updateSelectBtn);
}

document.addEventListener("click", (e) => {
  if (!MV_ACTIVE_SEL) return;
  const portal = document.getElementById("mvDropPortal");
  if (portal && portal.contains(e.target)) return;
  if (MV_ACTIVE_SEL._mvBtn && MV_ACTIVE_SEL._mvBtn.contains(e.target)) return;
  closeSelectMenu();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSelectMenu(); });
window.addEventListener("resize", closeSelectMenu);
window.addEventListener("scroll", (e) => {
  const portal = document.getElementById("mvDropPortal");
  if (portal && portal.contains(e.target)) return;
  closeSelectMenu();
}, true);

let _selRaf = null;
function mutAffectsSelect(m) {
  if (m.target && m.target.tagName === "SELECT") return true;
  for (const node of m.addedNodes) {
    if (node.nodeType !== 1) continue;
    if (node.tagName === "SELECT" || node.tagName === "OPTION" || (node.querySelector && node.querySelector("select"))) {
      return true;
    }
  }
  return false;
}
const _selObs = new MutationObserver((muts) => {
  const portal = document.getElementById("mvDropPortal");
  let relevant = false;
  for (const m of muts) {
    if (portal && portal.contains(m.target)) continue;
    if (mutAffectsSelect(m)) {
      relevant = true;
      break;
    }
  }
  if (!relevant || _selRaf) return;
  _selRaf = requestAnimationFrame(() => {
    _selRaf = null;
    syncSelects();
  });
});
document.addEventListener("DOMContentLoaded", () => {
  syncSelects();
  _selObs.observe(document.body, { childList: true, subtree: true });
});

/* ==================== INSTANT STALE-WHILE-REVALIDATE CACHE FOR /api/admin/summary ==================== */
(function installSummaryCache() {
  if (typeof window === "undefined" || typeof window.fetch !== "function" || window.__mvFetchPatched) return;
  window.__mvFetchPatched = true;
  const origFetch = window.fetch.bind(window);
  const SUM_KEY = "mv_admin_summary_cache_v1";

  window.fetch = async function (input, init) {
    const url = typeof input === "string" ? input : (input && input.url) || "";
    const method = ((init && init.method) || (typeof input === "object" && input && input.method) || "GET").toUpperCase();
    const isSummary = method === "GET" && /\/api\/admin\/summary(\?|$)/.test(url);

    if (!isSummary) return origFetch(input, init);

    const isForced = Boolean(init && init.headers && (init.headers["x-mv-fresh"] || init.headers["X-MV-Fresh"]));
    let cached = null;
    try { cached = sessionStorage.getItem(SUM_KEY); } catch {}

    // If we have a recent cached summary and this is initial page mount, return it immediately and refresh in background
    if (cached && !isForced && !window.__mvSummaryServedOnce) {
      window.__mvSummaryServedOnce = true;
      origFetch(input, init)
        .then((res) => (res.ok ? res.clone().text() : null))
        .then((freshText) => {
          if (freshText && freshText !== cached) {
            try { sessionStorage.setItem(SUM_KEY, freshText); } catch {}
            window.dispatchEvent(new CustomEvent("mivora:data-changed"));
          }
        })
        .catch(() => {});
      return new Response(cached, {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }

    const res = await origFetch(input, init);
    if (res.ok) {
      res.clone().text().then((txt) => {
        try { sessionStorage.setItem(SUM_KEY, txt); } catch {}
      }).catch(() => {});
    }
    return res;
  };
})();