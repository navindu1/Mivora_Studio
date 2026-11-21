function renderCustomers() {
  const q = qv();
  const L = cl().filter((c) => (c.n + c.ph + c.city).toLowerCase().includes(q));
  return `<div class="g card sc"><table><tr><th>Customer<th>City<th>Orders<th>Lifetime spend<th>Return rate<th>Tags</tr>${
    L.map(
      (c) =>
        `<tr onclick="drw('${c.ph}')" style="cursor:pointer"><td>${E(c.n)}<br><small class="mu">${c.ph}</small><td>${E(c.city)}<td>${c.o.length}<td>${fm(c.ltv)}<td>${Math.round(c.rr * 100)}%<td>${c.vip ? '<span class="pill ok">VIP / Repeat</span> ' : ""}${c.risk ? '<span class="pill er">High Return Risk</span>' : ""}</tr>`
    ).join("") || `<tr><td colspan="6" class="mu">No customers yet. Customers appear automatically once orders are placed.</td></tr>`
  }</table></div>`;
}

initPage(renderCustomers);