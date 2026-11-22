function renderCustomers() {
  const q = qv();
  const L = cl().filter((c) => (c.n + c.ph + c.city).toLowerCase().includes(q));
  return `<div class="g card sc"><table><thead><tr><th>Customer</th><th>City</th><th>Orders</th><th>Lifetime spend</th><th>Return rate</th><th>Tags</th></tr></thead><tbody>${
    L.map(
      (c) =>
        `<tr onclick="drw('${E(c.ph)}')" style="cursor:pointer"><td>${E(c.n)}<br><small class="mu">${E(c.ph)}</small></td><td>${E(c.city)}</td><td>${c.o.length}</td><td>${fm(c.ltv)}</td><td>${Math.round(c.rr * 100)}%</td><td>${c.vip ? '<span class="pill ok">VIP / Repeat</span> ' : ""}${c.risk ? '<span class="pill er">High Return Risk</span>' : ""}</td></tr>`
    ).join("") || `<tr><td colspan="6" class="mu">No customers yet. Customers appear automatically once orders are placed.</td></tr>`
  }</tbody></table></div>`;
}

initPage(renderCustomers);