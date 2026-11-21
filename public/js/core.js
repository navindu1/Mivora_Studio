// Mivora Studio v2.4 - Working Mini Sidebar, Theme Cycle Icon & Liquid Glass Dialogs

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
const CL = {
  Ivory: "#d9cdb4",
  Wine: "#6A040F",
  Sand: "#c9b08a",
  Rose: "#d98a96",
  Black: "#2a2124",
  Maroon: "#7b1621",
  Olive: "#6b6b3a",
  Cream: "#e8dcc0",
  Champagne: "#d6b98a",
  White: "#f4f1ea",
  Gold: "#c9a24b",
  Red: "#9b111e",
};
const EVC = {
  Drop: "#6A040F",
  Restock: "#1f7a4d",
  Photoshoot: "#8a5a14",
  "Ad launch": "#5a3a8a",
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
const E = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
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
  const headers = isForm ? {} : { "content-type": "application/json" };
  const res = await fetch(url, { ...options, headers: { ...headers, ...(options.headers || {}) } });
  if (res.status === 401) {
    sessionStorage.removeItem("mv_cache");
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

    sync("MySQL Live");

    if (!splashActive && (!silent || changed)) {
      if (silent) AN = 0;
      draw();
    }
  } catch (err) {
    sync("Sync error");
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
const pay = (o) => o.pay !== "COD" ? "Paid" : o.set ? "Settled" : o.st >= 3 && o.st < 5 ? "With courier" : o.st === 4 ? "COD due" : "Pending";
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
      // Keep the most recent name / address / WhatsApp on file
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

function buildStatusWhatsAppUrl(o, statusIndex) {
  const ph = waN(o.wa || o.phone);
  if (!ph) return "";
  const brand = sh().name || "Mivora";
  const itemText = o.items.map((i) => `${i.q}× ${i.name || pr(i.p).name} (${i.s}/${i.c})`).join(", ");
  const messages = {
    1: `Hi ${o.cust}, your ${brand} order ${o.id} (${itemText}) is *Confirmed*! Total: ${fm(ot(o))}. We'll pack it shortly.`,
    2: `Hi ${o.cust}, your ${brand} order ${o.id} is *Packed* and ready for courier handover (${o.courier}${o.trk ? " · " + o.trk : ""}).`,
    3: `Hi ${o.cust}, great news! Your ${brand} order ${o.id} has been *Dispatched* via *${o.courier}*.\nTracking No: *${o.trk || "Pending"}*\n${o.pay === "COD" ? `COD Amount: ${fm(ot(o))}` : "Prepaid"}. Thank you for wearing your aura!`,
    4: `Hi ${o.cust}, your ${brand} order ${o.id} has been *Delivered*! We hope you love your pieces. Let us know your feedback!`,
  };
  const msg = messages[statusIndex];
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
  await fetch("/api/auth/logout", { method: "POST" });
  sessionStorage.removeItem("mv_loaded");
  sessionStorage.removeItem("mv_cache");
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

  if (animate) {
    void view.offsetWidth;
    view.className = "an";
  }

  if (typeof pageAfterRender === "function") pageAfterRender();
  if (animate) cnt();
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
    $("#q").oninput = () => { if (["inv", "ord", "cus"].includes(activePage)) draw(); };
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
      if ($("#dr")) $("#dr").classList.remove("on");
      if ($("#profWrap")) $("#profWrap").classList.remove("open");
    }
  });

  const ld = $("#ld");
  if (ld && !sessionStorage.getItem("mv_loaded")) {
    splashActive = true;
    sessionStorage.setItem("mv_loaded", "1");
    setTimeout(() => {
      splashActive = false;
      AN = 1;
      if (hasCache) draw();
      ld.classList.add("out");
      setTimeout(() => ld.remove(), 750);
    }, 1850);
    refreshData(false);
  } else {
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