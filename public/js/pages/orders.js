let OV = "kan";
const SEL_ORD = new Set();

function tgOrdSel(code, checked) {
  if (checked) SEL_ORD.add(code);
  else SEL_ORD.delete(code);
  draw();
}

function tgAllOrd(checked, codes) {
  SEL_ORD.clear();
  if (checked) codes.forEach((c) => SEL_ORD.add(c));
  draw();
}

function selectPackedOrders() {
  SEL_ORD.clear();
  S.O.filter((o) => o.st === 2).forEach((o) => SEL_ORD.add(o.id));
  if (!SEL_ORD.size) {
    toast("No orders currently in Packed status", "er");
  } else {
    OV = "list";
    toast(`Selected ${SEL_ORD.size} packed order(s)`, "ok");
  }
  draw();
}

function renderOrders() {
  const q = qv();
  const L = S.O.filter((o) => (o.id + o.cust + o.phone + o.ch + (o.trk || "")).toLowerCase().includes(q)).sort((a, b) =>
    b.id.localeCompare(a.id)
  );

  // Drop stale selections if orders were deleted
  const validSet = new Set(S.O.map((o) => o.id));
  [...SEL_ORD].forEach((c) => { if (!validSet.has(c)) SEL_ORD.delete(c); });

  const allCodes = L.map((o) => o.id);
  const allChecked = allCodes.length > 0 && allCodes.every((c) => SEL_ORD.has(c));

  const card = (o) =>
    `<div class="oc" draggable="true" ondragstart="event.dataTransfer.setData('text','${o.id}')" onclick="invM('${o.id}')">` +
  `<div class="oc-head">` +
    `<span class="oc-id">${E(o.id)}</span>` +
    `<span class="pill">${E(o.ch)}</span>` +
  `</div>` +
  `<div class="oc-body">` +
    `<div class="oc-cust">${E(o.cust)}</div>` +
    `<div class="oc-items">${o.items.map((i) => `${E(i.name || pr(i.p).name)} · ${E(i.s)}/${E(i.c)} ×${i.q}`).join("<br>")}</div>` +
  `</div>` +
  `<div class="oc-meta">` +
    `<span class="oc-price">${fm(ot(o))}</span>` +
    `<span class="pill ${o.pay === "COD" ? "wn" : "ok"}">${E(o.pay)}</span>` +
  `</div>` +
  `<div class="oc-foot" onclick="event.stopPropagation()">` +
    `<select class="mvs" onchange="mv('${o.id}',+this.value)">${ST.map((s, idx) => `<option value="${idx}" ${idx === o.st ? "selected" : ""}>${s}</option>`).join("")}</select>` +
  `</div>` +
`</div>`

    `<b>${o.id}</b> <span class="pill">${o.ch}</span><div>${E(o.cust)}</div>` +
    `<div class="mu">${o.items.map((i) => `${E(i.name || pr(i.p).name)} ${i.s}/${E(i.c)} ×${i.q}`).join(", ")}</div>` +
    `<div style="display:flex;justify-content:space-between;margin-top:6px"><b>${fm(ot(o))}</b><span class="pill">${o.pay}</span></div>` +
    `<select class="mvs" onclick="event.stopPropagation()" onchange="mv('${o.id}',+this.value)">${ST.map((s, i) => `<option value="${i}" ${i === o.st ? "selected" : ""}>${s}</option>`).join("")}</select></div>`;

  const kan = `<div class="kan">${ST.map(
    (s, i) =>
      `<div class="g col" ondragover="event.preventDefault();this.classList.add('ov')" ondragleave="this.classList.remove('ov')" ondrop="this.classList.remove('ov');mv(event.dataTransfer.getData('t'),${i})"><h4>${s}<span class="pill">${L.filter((o) => o.st === i).length}</span></h4>${L.filter((o) => o.st === i).map(card).join("")}</div>`
  ).join("")}</div>`;

  const tb = `<div class="g card sc"><table><tr><th style="width:32px"><input type="checkbox" style="width:16px;height:16px;cursor:pointer" ${allChecked ? "checked" : ""} onchange="tgAllOrd(this.checked,${E(JSON.stringify(allCodes))})"><th>Order<th>Customer<th>Channel<th>Total<th>Payment<th>Courier / Tracking<th>Status<th>Notify</tr>${
    L.map((o) => {
      const waUrl = buildStatusWhatsAppUrl(o, o.st);
      const checked = SEL_ORD.has(o.id);
      return `<tr><td><input type="checkbox" style="width:16px;height:16px;cursor:pointer" ${checked ? "checked" : ""} onchange="tgOrdSel('${o.id}',this.checked)"><td><a style="cursor:pointer;color:var(--ac);font-weight:700" onclick="invM('${o.id}')">${o.id}</a><td>${E(o.cust)}<br><small class="mu">${o.phone}</small><td>${o.ch}<td>${fm(ot(o))}<td>${o.pay}<br><small class="mu">${pay(o)}</small><td>${E(o.courier)}<br><small class="mu">${E(o.trk) || "—"}</small><td><select onchange="mv('${o.id}',+this.value)">${ST.map((s, i) => `<option value="${i}" ${i === o.st ? "selected" : ""}>${s}</option>`).join("")}</select><td>${waUrl ? `<a class="btn sm s" target="_blank" rel="noopener" href="${waUrl}">WhatsApp</a>` : `<span class="mu">—</span>`}</tr>`;
    }).join("") || `<tr><td colspan="9" class="mu">No orders found.</td></tr>`
  }</table></div>`;

  const bulkBar = SEL_ORD.size
    ? `<div class="g inv-bar" style="border-color:var(--ac)">` +
        `<b>${SEL_ORD.size} order(s) selected · ${Math.ceil(SEL_ORD.size / 2)} A4 sheet(s)</b>` +
        `<span style="flex:1"></span>` +
        `<button type="button" class="btn sm" onclick="printBulkLabels([...SEL_ORD])">Print Labels</button>` +
        `<button type="button" class="btn sm s" onclick="downloadBulkLabels([...SEL_ORD])">Download Combined Labels</button>` +
        `<button type="button" class="btn sm s" onclick="exportCourierCsv([...SEL_ORD])">Courier CSV</button>` +
        `<button type="button" class="btn sm s" onclick="SEL_ORD.clear();draw()">Clear</button>` +
      `</div>`
    : "";

  return (
    `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">` +
      `<span class="tabs"><span class="${OV === "kan" ? "on" : ""}" onclick="OV='kan';draw()">Board</span><span class="${OV !== "kan" ? "on" : ""}" onclick="OV='list';draw()">List &amp; Bulk Print</span></span>` +
      `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">` +
        `<button type="button" class="btn sm s" onclick="selectPackedOrders()">Select All Packed</button>` +
        `<a class="btn sm s" href="/track" target="_blank" rel="noopener">Open /track Page</a>` +
        `<small class="mu">${L.length} order(s)</small>` +
      `</div>` +
    `</div>` +
    bulkBar +
    (OV === "kan" ? kan : tb)
  );
}

initPage(renderOrders);