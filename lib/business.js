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

module.exports = {
  escapeHtml,
  validateOrderStatus,
  getPaymentLabel,
  normalizePhoneSL,
  createRateLimiter,
};
