// Pure business logic & validation helpers (shared & unit-tested)

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

function validateOrderStatus(status) {
  const n = Number(status);
  if (!Number.isInteger(n) || n < 0 || n > 6) {
    throw new Error("Order status must be an integer between 0 and 6");
  }
  return n;
}

function getPaymentLabel(order) {
  if (!order) return "Pending";
  if (order.pay !== "COD") return "Paid";
  if (order.set) return "Settled";
  if (order.st === 4) return "COD due";
  if (order.st === 3) return "With courier";
  return "Pending";
}

function normalizePhoneSL(raw) {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith("0094")) d = "0" + d.slice(4);
  else if (d.startsWith("94") && d.length === 11) d = "0" + d.slice(2);
  else if (d.length === 9 && d.startsWith("7")) d = "0" + d;
  return d || String(raw || "").trim();
}

function createRateLimiter(maxAttempts, windowMs) {
  const store = new Map();

  function prune(now) {
    if (store.size < 200) return;
    for (const [k, rec] of store.entries()) {
      if (now > rec.resetAt) store.delete(k);
    }
  }

  return {
    check(key) {
      const now = Date.now();
      const rec = store.get(key);
      if (!rec) return null;
      if (now > rec.resetAt) {
        store.delete(key);
        return null;
      }
      if (rec.count >= maxAttempts) {
        const mins = Math.max(1, Math.ceil((rec.resetAt - now) / 60000));
        return `Too many attempts. Try again in ${mins} minute(s).`;
      }
      return null;
    },
    hit(key) {
      const now = Date.now();
      prune(now);
      const rec = store.get(key);
      if (!rec || now > rec.resetAt) {
        store.set(key, { count: 1, resetAt: now + windowMs });
      } else {
        rec.count += 1;
      }
    },
    reset(key) {
      store.delete(key);
    },
  };
}

const STAGE_LABELS = ["New", "Confirmed", "Packed", "Dispatched", "Delivered"];

function shiftIsoDate(baseIso, deltaDays) {
  const [y, m, d] = String(baseIso).slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function computeAdminSummary({
  products = [],
  variants = [],
  orders = [],
  orderItems = [],
  expenses = [],
  todayStr,
  isAdmin = true,
}) {
  const today = String(todayStr || new Date().toISOString().slice(0, 10)).slice(0, 10);

  // Inventory totals per product
  const qtyByProd = {};
  for (const v of variants) {
    const pid = Number(v.product_id);
    qtyByProd[pid] = (qtyByProd[pid] || 0) + (Number(v.qty) || 0);
  }

  let currentInventoryCount = 0;
  let activeStylesCount = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let inventoryRetailValue = 0;
  const catMap = {};

  for (const p of products) {
    if (p.archived) continue;
    activeStylesCount += 1;
    const units = qtyByProd[Number(p.id)] || 0;
    const price = Number(p.price) || 0;
    const thr = Number(p.thr) || 0;
    const cat = String(p.cat || "General").trim() || "General";

    currentInventoryCount += units;
    inventoryRetailValue += units * price;
    if (units <= 0) outOfStockCount += 1;
    else if (units <= thr) lowStockCount += 1;

    if (!catMap[cat]) catMap[cat] = { category: cat, units: 0, styles: 0, retailValue: 0 };
    catMap[cat].units += units;
    catMap[cat].styles += 1;
    catMap[cat].retailValue += units * price;
  }

  const inventoryByCategory = Object.values(catMap).sort((a, b) => b.units - a.units);

  // Order totals & COGS per order
  const itemsByOrder = {};
  for (const it of orderItems) {
    const oid = Number(it.order_id);
    if (!itemsByOrder[oid]) itemsByOrder[oid] = [];
    itemsByOrder[oid].push(it);
  }

  let totalActiveOrders = 0;
  let inProgressOrders = 0;
  let ordersToPack = 0;
  let packedOrders = 0;
  let dispatchedOrders = 0;
  let deliveredOrders = 0;
  let todayRevenue = 0;
  let totalRevenue = 0;
  let totalCogs = 0;
  let codPending = 0;

  const stageBuckets = STAGE_LABELS.map((stage, idx) => ({ stage, status: idx, count: 0, value: 0 }));

  const activeOrderRecords = [];

  for (const o of orders) {
    const st = Number(o.status);
    if (st < 0 || st >= 5) continue; // Exclude Returned (5) and Cancelled (6)
    const its = itemsByOrder[Number(o.id)] || [];
    const sub = its.reduce((s, it) => s + (Number(it.unit_price) || 0) * (Number(it.qty) || 0), 0);
    const cogs = its.reduce((s, it) => s + (Number(it.unit_cost) || 0) * (Number(it.qty) || 0), 0);
    const total = sub + (Number(o.ship_fee) || 0) - (Number(o.discount) || 0);
    const dateKey = String(o.order_date || "").slice(0, 10);

    totalActiveOrders += 1;
    if (st < 4) inProgressOrders += 1;
    if (st <= 1) ordersToPack += 1;
    if (st === 2) packedOrders += 1;
    if (st === 3) dispatchedOrders += 1;
    if (st === 4) deliveredOrders += 1;

    totalRevenue += total;
    totalCogs += cogs;
    if (dateKey === today) todayRevenue += total;
    if (o.pay_method === "COD" && st >= 3 && st <= 4 && !o.cod_settled) codPending += total;

    if (stageBuckets[st]) {
      stageBuckets[st].count += 1;
      stageBuckets[st].value += total;
    }

    activeOrderRecords.push({ dateKey, total, cogs });
  }

  const totalExpenses = isAdmin
    ? expenses.reduce((s, x) => s + (Number(x.amount) || 0), 0)
    : 0;
  const netProfit = isAdmin ? Math.round(totalRevenue - totalCogs - totalExpenses) : null;
  const profitMargin = isAdmin && totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) : null;

  // Build Recharts trend series (7D, 30D, 12M)
  function buildDailySeries(days) {
    const buckets = {};
    const keys = [];
    for (let i = days - 1; i >= 0; i--) {
      const k = shiftIsoDate(today, -i);
      keys.push(k);
      buckets[k] = { key: k, label: k.slice(5), revenue: 0, cogs: 0, expenses: 0, orders: 0 };
    }
    for (const rec of activeOrderRecords) {
      if (buckets[rec.dateKey]) {
        buckets[rec.dateKey].revenue += rec.total;
        buckets[rec.dateKey].cogs += rec.cogs;
        buckets[rec.dateKey].orders += 1;
      }
    }
    if (isAdmin) {
      for (const x of expenses) {
        const k = String(x.exp_date || "").slice(0, 10);
        if (buckets[k]) buckets[k].expenses += Number(x.amount) || 0;
      }
    }
    return keys.map((k) => {
      const b = buckets[k];
      return {
        label: b.label,
        revenue: Math.round(b.revenue),
        profit: isAdmin ? Math.round(b.revenue - b.cogs - b.expenses) : null,
        orders: b.orders,
      };
    });
  }

  function buildMonthlySeries(months) {
    const [ty, tm] = today.split("-").map(Number);
    const buckets = {};
    const keys = [];
    for (let i = months - 1; i >= 0; i--) {
      const dt = new Date(Date.UTC(ty, (tm || 1) - 1 - i, 1));
      const k = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
      const lbl = dt.toLocaleString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
      keys.push(k);
      buckets[k] = { key: k, label: lbl, revenue: 0, cogs: 0, expenses: 0, orders: 0 };
    }
    for (const rec of activeOrderRecords) {
      const mk = rec.dateKey.slice(0, 7);
      if (buckets[mk]) {
        buckets[mk].revenue += rec.total;
        buckets[mk].cogs += rec.cogs;
        buckets[mk].orders += 1;
      }
    }
    if (isAdmin) {
      for (const x of expenses) {
        const mk = String(x.exp_date || "").slice(0, 7);
        if (buckets[mk]) buckets[mk].expenses += Number(x.amount) || 0;
      }
    }
    return keys.map((k) => {
      const b = buckets[k];
      return {
        label: b.label,
        revenue: Math.round(b.revenue),
        profit: isAdmin ? Math.round(b.revenue - b.cogs - b.expenses) : null,
        orders: b.orders,
      };
    });
  }

  return {
    kpis: {
      totalActiveOrders,
      inProgressOrders,
      ordersToPack,
      packedOrders,
      dispatchedOrders,
      deliveredOrders,
      currentInventoryCount,
      activeStylesCount,
      lowStockCount,
      outOfStockCount,
      inventoryRetailValue: Math.round(inventoryRetailValue),
      todayRevenue: Math.round(todayRevenue),
      totalRevenue: Math.round(totalRevenue),
      codPending: Math.round(codPending),
      netProfit,
      profitMargin,
    },
    ordersByStage: stageBuckets.map((b) => ({ ...b, value: Math.round(b.value) })),
    inventoryByCategory: inventoryByCategory.map((c) => ({ ...c, retailValue: Math.round(c.retailValue) })),
    trends: {
      "7D": buildDailySeries(7),
      "30D": buildDailySeries(30),
      "12M": buildMonthlySeries(12),
    },
  };
}

function formatWhatsAppStatusMessage({
  brand = "Mivora",
  orderCode,
  customerName,
  items = [],
  totalFormatted,
  payMethod = "COD",
  courier = "Pronto",
  trackingNo = "",
  trackUrl = "",
  bankDetails = "",
  statusIndex,
}) {
  const b = String(brand || "Mivora").trim();
  const bUp = b.toUpperCase();
  const itemsLines = items.map((i) => `• ${i.q}× ${i.name} (${i.s} · ${i.c})`).join("\n");
  const payLine = payMethod === "COD" ? `${totalFormatted} (Cash on Delivery)` : `${totalFormatted} (${payMethod})`;
  const bankBlock = payMethod === "Bank Transfer" && bankDetails
    ? `\n\n*Bank Transfer Details*\n${String(bankDetails).replace(/ \| /g, "\n")}`
    : "";

  const templates = {
    1: `*${bUp}*\nOrder Confirmation\n\nDear ${customerName},\nThank you for your order with ${b}. Your order has been confirmed and is now being prepared.\n\n*Order Ref:* ${orderCode}\n*Items:*\n${itemsLines}\n\n*Total:* ${payLine}${bankBlock}\n\nTrack your order:\n${trackUrl}\n\nWarm regards,\n${b}`,
    2: `*${bUp}*\nOrder Packed & Ready\n\nDear ${customerName},\nYour order *${orderCode}* has been carefully packed and scheduled for handover to *${courier}*.\n\n*Items:*\n${itemsLines}${trackingNo ? `\n*Waybill No:* ${trackingNo}` : ""}\n\nTrack your order:\n${trackUrl}\n\nWarm regards,\n${b}`,
    3: `*${bUp}*\nOrder Dispatched\n\nDear ${customerName},\nYour order *${orderCode}* is on its way via *${courier}*.\n\n*Tracking No:* ${trackingNo || "Pending update"}\n${payMethod === "COD" ? `*Amount Due (COD):* ${totalFormatted}` : `*Payment:* Prepaid (${payMethod}) — No balance due`}\n\nTrack live status:\n${trackUrl}\n\nWarm regards,\n${b}`,
    4: `*${bUp}*\nOrder Delivered\n\nDear ${customerName},\nYour order *${orderCode}* has been delivered. We hope you love your new ${b} pieces.\n\nIf you need any assistance with sizing or care, please reply directly to this message.\n\nThank you for choosing ${b}.`,
  };
  return templates[statusIndex] || "";
}

module.exports = {
  escapeHtml,
  validateOrderStatus,
  getPaymentLabel,
  normalizePhoneSL,
  createRateLimiter,
  computeAdminSummary,
  formatWhatsAppStatusMessage,
};
