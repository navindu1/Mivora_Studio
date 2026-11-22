const BAT_STEPS = ["Ordered", "In Production", "Shipped", "Received"];

function renderSuppliers() {
  const adm = isAdmin();
  const supName = (id) => (S.sup.find((s) => s.id == id) || { name: "Unknown" }).name;

  return (
    `<div class="g page-bar is-stack">` +
      `<div class="page-bar-l"><span class="page-bar-title">Suppliers &amp; Batches</span><span class="inv-count">${S.sup.length} supplier${S.sup.length === 1 ? "" : "s"} · ${S.B.length} batch${S.B.length === 1 ? "" : "es"}</span></div>` +
      `<div class="page-bar-r">` +
        `<button type="button" class="btn s sm" onclick="supM()">+ Supplier</button>` +
        `<button type="button" class="btn sm" onclick="bM()">+ Purchase Batch</button>` +
      `</div>` +
    `</div>` +
    `<div class="grid c2e">${
      S.sup.map((s) =>
        `<div class="g card" style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">` +
          `<div><b>${E(s.name)}</b><div class="mu" style="font-size:12.5px;margin-top:2px">${E(s.type)} · ${E(s.city)}</div><div style="margin-top:6px;font-size:13px">${E(s.phone)}</div></div>` +
          (adm ? `<button type="button" class="btn sm s er" onclick="delSup(${s.id})">Remove</button>` : "") +
        `</div>`
      ).join("") ||
      `<div class="g card"><p class="mu">No suppliers added.</p></div>`
    }</div>` +
    `<div class="g card sc mv-reveal"><h3>Production &amp; Restock Batches</h3><table><thead><tr><th>Batch</th><th>Supplier</th><th>Items</th>${adm ? "<th>Total</th><th>Advance</th><th>Balance</th>" : ""}<th>ETA</th><th>Progress &amp; Status</th></tr></thead><tbody>${
      S.B.map((b) => {
        const stepIdx = Math.max(0, BAT_STEPS.indexOf(b.st));
        const pct = Math.round(((stepIdx + 1) / BAT_STEPS.length) * 100);
        return (
          `<tr>` +
            `<td><b>${E(b.id)}</b></td>` +
            `<td>${E(supName(b.s))}</td>` +
            `<td>${E(b.items)}</td>` +
            (adm ? `<td>${fm(b.cost)}</td><td>${fm(b.adv)}</td><td class="${b.cost > b.adv ? "wn" : "ok"}"><b>${fm(b.cost - b.adv)}</b></td>` : "") +
            `<td>${b.eta}</td>` +
            `<td style="min-width:170px">` +
              `<div class="bar" style="margin-bottom:6px"><i style="width:${pct}%"></i></div>` +
              `<select onchange="bst(${b.dbId},this.value)">${BAT_STEPS.map((s) => `<option ${s === b.st ? "selected" : ""}>${s}</option>`).join("")}</select>` +
            `</td>` +
          `</tr>`
        );
      }).join("") || `<tr><td colspan="${adm ? 8 : 5}" class="mu">No purchase batches.</td></tr>`
    }</tbody></table></div>`
  );
}

initPage(renderSuppliers);