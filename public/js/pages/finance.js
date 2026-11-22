function renderFinance() {
  const f = fin();
  const c = S.O.filter(cod);
  const held = c.reduce((s, o) => s + ot(o), 0);
  const sett = S.O.filter((o) => o.set).reduce((s, o) => s + ot(o), 0);
  const base = Math.max(f.rev, 1);

  const row = (l, amt, cls = "", isTotal = false) => {
    const pct = Math.min(100, Math.max(0, Math.round((Math.abs(amt) / base) * 100)));
    return (
      `<div style="padding:8px 0;border-bottom:${isTotal ? "0" : "1px solid var(--bd-subtle)"}">` +
        `<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:5px">` +
          `<span style="${isTotal ? "font-weight:700" : ""}">${l}</span>` +
          `<b class="${cls}">${fm(amt)}</b>` +
        `</div>` +
        `<div class="bar"><i style="width:${pct}%"></i></div>` +
      `</div>`
    );
  };

  return (
    `<div class="grid k5">${kpi("COD held by couriers", fm(held), "wn")}${kpi("Settled to bank", fm(sett), "ok")}${kpi("Net margin", f.m.toFixed(1) + "%", f.net < 0 ? "er" : "ok")}</div>` +
    `<div class="grid c2e">` +
      `<div class="g card"><h3>COD Settlement<button type="button" class="btn sm" onclick="settle()">Settle all</button></h3>${
        c.map((o) => `<div class="rw"><span><b>${E(o.id)}</b> · ${E(o.courier)}<br><small class="mu">${E(o.cust)}</small></span><span style="display:flex;align-items:center;gap:8px"><b>${fm(ot(o))}</b><button type="button" class="btn sm s" onclick="settle('${E(o.id)}')">Mark Settled</button></span></div>`).join("") ||
        "<p class='mu'>Nothing awaiting settlement.</p>"
      }</div>` +
      `<div class="g card"><h3>Profit &amp; Loss</h3>` +
        row("Gross revenue", f.rev) +
        row("− COGS", f.cogs) +
        row("− Ad spend", f.ex["Social Media Ads"]) +
        row("− Packaging & delivery", f.ex["Packaging & Labels"] + f.ex["Courier Charges"]) +
        row("− Other expenses", f.oth) +
        row("True net profit", f.net, f.net < 0 ? "er" : "ok", true) +
      `</div>` +
    `</div>` +
    `<div class="g card sc mv-reveal"><h3>Expense Ledger<button type="button" class="btn sm" onclick="expM()">+ Log Expense</button></h3><table><thead><tr><th>Date</th><th>Category</th><th>Note</th><th>Amount</th><th>Action</th></tr></thead><tbody>${
      S.X.map((x) => `<tr><td>${x.d}</td><td><span class="pill">${E(x.cat)}</span></td><td>${E(x.desc)}</td><td><b>${fm(x.amt)}</b></td><td><button type="button" class="btn sm s er" onclick="delExp(${x.id})">Delete</button></td></tr>`).join("") ||
      `<tr><td colspan="5" class="mu">No expenses logged yet.</td></tr>`
    }</tbody></table></div>`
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