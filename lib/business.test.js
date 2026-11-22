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
