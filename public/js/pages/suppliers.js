function renderSuppliers() {
  const supName = (id) => (S.sup.find((s) => s.id == id) || { name: "Unknown" }).name;

  return (
    `<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn s" onclick="supM()">+ Supplier</button><button class="btn" onclick="bM()">+ Purchase Batch</button></div>` +
    `<div class="grid c2e">${
      S.sup.map((s) => `<div class="g card"><b>${E(s.name)}</b><div class="mu">${E(s.type)} · ${E(s.city)}</div><div>${E(s.phone)}</div></div>`).join("") ||
      `<div class="g card"><p class="mu">No suppliers yet. Click <b>+ Supplier</b> to add manufacturers or fabric vendors.</p></div>`
    }</div>` +
    `<div class="g card sc"><h3>Production & Restock Batches</h3><table><tr><th>Batch<th>Supplier<th>Items<th>Total<th>Advance<th>Balance<th>ETA<th>Status</tr>${
      S.B.map(
        (b) =>
          `<tr><td>${b.id}<td>${E(supName(b.s))}<td>${E(b.items)}<td>${fm(b.cost)}<td>${fm(b.adv)}<td class="${b.cost > b.adv ? "wn" : "ok"}">${fm(b.cost - b.adv)}<td>${b.eta}<td><select onchange="bst(${b.dbId},this.value)">${["Ordered", "In Production", "Shipped", "Received"].map((s) => `<option ${s === b.st ? "selected" : ""}>${s}</option>`).join("")}</select></tr>`
      ).join("") || `<tr><td colspan="8" class="mu">No purchase batches recorded yet.</td></tr>`
    }</table></div>`
  );
}

initPage(renderSuppliers);