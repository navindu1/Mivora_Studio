function renderFinance() {
  const f = fin();
  const c = S.O.filter(cod);
  const held = c.reduce((s, o) => s + ot(o), 0);
  const sett = S.O.filter((o) => o.set).reduce((s, o) => s + ot(o), 0);
  const row = (l, val, cls = "") =>
    `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--gb)"><span>${l}</span><b class="${cls}">${val}</b></div>`;

  return (
    `<div class="grid k5">${kpi("COD held by couriers", fm(held), "wn")}${kpi("Settled to bank", fm(sett), "ok")}${kpi("Net margin", f.m.toFixed(1) + "%")}</div>` +
    `<div class="grid c2e">` +
    `<div class="g card"><h3>COD Settlement<button class="btn sm" onclick="settle()">Settle all</button></h3>${c.map((o) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0"><span>${o.id} · ${E(o.courier)}<br><small class="mu">${E(o.cust)}</small></span><span><b>${fm(ot(o))}</b> <button class="btn sm s" onclick="settle('${o.id}')">Mark Settled</button></span></div>`).join("") || "<p class='mu'>Nothing awaiting settlement.</p>"}</div>` +
    `<div class="g card"><h3>Profit & Loss</h3>${row("Gross revenue", fm(f.rev))}${row("− COGS", fm(f.cogs))}${row("− Ad spend", fm(f.ex["Social Media Ads"]))}${row("− Packaging & delivery", fm(f.ex["Packaging & Labels"] + f.ex["Courier Charges"]))}${row("− Other expenses", fm(f.oth))}${row("True net profit", fm(f.net), f.net < 0 ? "er" : "ok")}</div>` +
    `</div>` +
    `<div class="g card sc"><h3>Expense Ledger<button class="btn sm" onclick="expM()">+ Log Expense</button></h3><table><tr><th>Date<th>Category<th>Note<th>Amount<th>Action</tr>${
      S.X.map((x) => `<tr><td>${x.d}<td>${E(x.cat)}<td>${E(x.desc)}<td>${fm(x.amt)}<td><button class="btn sm s er" onclick="delExp(${x.id})">Delete</button></tr>`).join("") ||
      `<tr><td colspan="5" class="mu">No expenses logged yet.</td></tr>`
    }</table></div>`
  );
}

async function delExp(id) {
  const ok = await showConfirm("Delete this expense entry from the ledger?", {
    title: "Delete Expense",
    confirmText: "Delete",
    danger: true,
  });
  if (!ok) return;
  try {
    await apiCall(`/api/expenses/${id}`, { method: "DELETE" });
    toast("Expense deleted", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Delete Failed", type: "er" });
  }
}

initPage(renderFinance);