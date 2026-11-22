const test = require("node:test");
const assert = require("node:assert/strict");
const {
  escapeHtml,
  validateOrderStatus,
  getPaymentLabel,
  normalizePhoneSL,
  createRateLimiter,
} = require("./business");

test("escapeHtml escapes &, <, >, double quotes, and single quotes", () => {
  assert.equal(
    escapeHtml(`<a onclick="x('1')">Tom & Jerry</a>`),
    "&lt;a onclick=&quot;x(&#39;1&#39;)&quot;&gt;Tom &amp; Jerry&lt;/a&gt;"
  );
  assert.equal(escapeHtml(null), "");
  assert.equal(escapeHtml(undefined), "");
});

test("validateOrderStatus accepts integers 0..6 and rejects invalid values", () => {
  for (let i = 0; i <= 6; i++) {
    assert.equal(validateOrderStatus(i), i);
    assert.equal(validateOrderStatus(String(i)), i);
  }
  assert.throws(() => validateOrderStatus(-1), /integer between 0 and 6/);
  assert.throws(() => validateOrderStatus(7), /integer between 0 and 6/);
  assert.throws(() => validateOrderStatus(2.5), /integer between 0 and 6/);
  assert.throws(() => validateOrderStatus("abc"), /integer between 0 and 6/);
});

test("getPaymentLabel distinguishes Paid, Settled, With courier, COD due, and Pending", () => {
  assert.equal(getPaymentLabel({ pay: "Bank Transfer", st: 0, set: false }), "Paid");
  assert.equal(getPaymentLabel({ pay: "COD", st: 4, set: true }), "Settled");
  assert.equal(getPaymentLabel({ pay: "COD", st: 3, set: false }), "With courier");
  assert.equal(getPaymentLabel({ pay: "COD", st: 4, set: false }), "COD due");
  assert.equal(getPaymentLabel({ pay: "COD", st: 2, set: false }), "Pending");
  assert.equal(getPaymentLabel({ pay: "COD", st: 5, set: false }), "Pending");
});

test("normalizePhoneSL normalizes +94, 0094, and 9-digit Sri Lankan mobile numbers", () => {
  assert.equal(normalizePhoneSL("+94 77 123 4567"), "0771234567");
  assert.equal(normalizePhoneSL("0094714567890"), "0714567890");
  assert.equal(normalizePhoneSL("768891234"), "0768891234");
  assert.equal(normalizePhoneSL("077-123-4567"), "0771234567");
});

test("createRateLimiter blocks after maxAttempts and clears on reset", () => {
  const lim = createRateLimiter(3, 60_000);
  assert.equal(lim.check("k1"), null);
  lim.hit("k1");
  lim.hit("k1");
  assert.equal(lim.check("k1"), null);
  lim.hit("k1");
  assert.match(lim.check("k1"), /Too many attempts/);
  lim.reset("k1");
  assert.equal(lim.check("k1"), null);
});

test("computeAdminSummary calculates active orders, inventory count, charts, and admin redaction", () => {
  const { computeAdminSummary } = require("./business");
  const sample = {
    todayStr: "2026-11-22",
    products: [
      { id: 1, cat: "Dresses", price: 10000, thr: 5, archived: false },
      { id: 2, cat: "Tops", price: 5000, thr: 5, archived: false },
      { id: 3, cat: "Pants", price: 7000, thr: 5, archived: false },
      { id: 4, cat: "Old", price: 4000, thr: 5, archived: true },
    ],
    variants: [
      { product_id: 1, qty: 12 },
      { product_id: 2, qty: 3 },
      { product_id: 3, qty: 0 },
      { product_id: 4, qty: 20 },
    ],
    orders: [
      { id: 10, status: 0, order_date: "2026-11-22", pay_method: "Bank Transfer", ship_fee: 400, discount: 0, cod_settled: false },
      { id: 11, status: 3, order_date: "2026-11-21", pay_method: "COD", ship_fee: 400, discount: 100, cod_settled: false },
      { id: 12, status: 4, order_date: "2026-11-20", pay_method: "COD", ship_fee: 400, discount: 0, cod_settled: true },
      { id: 13, status: 6, order_date: "2026-11-22", pay_method: "COD", ship_fee: 400, discount: 0, cod_settled: false },
    ],
    orderItems: [
      { order_id: 10, unit_price: 10000, unit_cost: 4000, qty: 1 },
      { order_id: 11, unit_price: 5000, unit_cost: 2000, qty: 2 },
      { order_id: 12, unit_price: 7000, unit_cost: 3000, qty: 1 },
      { order_id: 13, unit_price: 9000, unit_cost: 4000, qty: 1 },
    ],
    expenses: [{ exp_date: "2026-11-22", amount: 1500 }],
  };

  const adminRes = computeAdminSummary({ ...sample, isAdmin: true });
  assert.equal(adminRes.kpis.totalActiveOrders, 3);
  assert.equal(adminRes.kpis.inProgressOrders, 2);
  assert.equal(adminRes.kpis.ordersToPack, 1);
  assert.equal(adminRes.kpis.currentInventoryCount, 15);
  assert.equal(adminRes.kpis.activeStylesCount, 3);
  assert.equal(adminRes.kpis.lowStockCount, 1);
  assert.equal(adminRes.kpis.outOfStockCount, 1);
  assert.equal(adminRes.kpis.todayRevenue, 10400);
  assert.equal(adminRes.kpis.codPending, 10300);
  assert.equal(adminRes.kpis.netProfit, 10400 + 10300 + 7400 - (4000 + 4000 + 3000) - 1500);
  assert.equal(adminRes.ordersByStage.length, 5);
  assert.equal(adminRes.inventoryByCategory[0].category, "Dresses");
  assert.equal(adminRes.trends["7D"].length, 7);
  assert.equal(adminRes.trends["30D"].length, 30);
  assert.equal(adminRes.trends["12M"].length, 12);

  const staffRes = computeAdminSummary({ ...sample, isAdmin: false });
  assert.equal(staffRes.kpis.netProfit, null);
  assert.equal(staffRes.trends["7D"][6].profit, null);
});

test("formatWhatsAppStatusMessage produces clean structured messages for stages 1..4", () => {
  const { formatWhatsAppStatusMessage } = require("./business");
  const base = {
    brand: "Mivora Studio",
    orderCode: "MV-1042",
    customerName: "Naduni",
    items: [{ q: 1, name: "Velvet Midi Dress", s: "M", c: "Black" }],
    totalFormatted: "LKR 15,000",
    payMethod: "COD",
    courier: "Pronto",
    trackingNo: "TRK9001",
    trackUrl: "https://mivora.example/track?code=MV-1042",
  };
  const m1 = formatWhatsAppStatusMessage({ ...base, statusIndex: 1 });
  assert.match(m1, /\*MIVORA STUDIO\*/);
  assert.match(m1, /Order Confirmation/);
  assert.match(m1, /• 1× Velvet Midi Dress \(M · Black\)/);
  assert.match(m1, /Cash on Delivery/);

  const m2 = formatWhatsAppStatusMessage({ ...base, statusIndex: 2 });
  assert.match(m2, /Order Packed & Ready/);
  assert.match(m2, /\*Waybill No:\* TRK9001/);

  const m3 = formatWhatsAppStatusMessage({ ...base, statusIndex: 3, payMethod: "Bank Transfer" });
  assert.match(m3, /Order Dispatched/);
  assert.match(m3, /Prepaid \(Bank Transfer\)/);

  const m4 = formatWhatsAppStatusMessage({ ...base, statusIndex: 4 });
  assert.match(m4, /Order Delivered/);
  assert.equal(formatWhatsAppStatusMessage({ ...base, statusIndex: 0 }), "");
});
