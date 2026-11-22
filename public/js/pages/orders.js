// Mivora Studio v5 — Orders Kanban (FLIP + Tactile DnD) & List Floating Bulk Dock

let OV = "kan";
let ORD_CH = "ALL";
let ORD_PAY = "ALL";
const SEL_ORD = new Set();

function switchOrdersView(mode) {
  if (OV === mode) return;
  MVMotion.transition(() => {
    OV = mode;
    draw();
  });
}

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

function clearOrdSelection() {
  if (!SEL_ORD.size) return;
  SEL_ORD.clear();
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

function onCardDragStart(e, code) {
  e.dataTransfer.setData("text/plain", code);
  e.dataTransfer.effectAllowed = "move";
  requestAnimationFrame(() => e.target.classList.add("is-dragging"));
}
function onCardDragEnd(e) {
  e.target.classList.remove("is-dragging");
  document.querySelectorAll(".col.ov").forEach((c) => c.classList.remove("ov"));
}
async function onColDrop(e, colEl, targetStatus) {
  e.preventDefault();
  colEl.classList.remove("ov");
  const code = e.dataTransfer.getData("text/plain");
  if (!code) return;
  const rects = MVMotion.captureRects(".oc", "data-flip-id");
  await mv(code, targetStatus);
  MVMotion.playFlip(rects, ".oc", "data-flip-id");
}

function renderOrders() {
  const q = qv();
  const L = S.O.filter((o) => {
    const matchQ = `${o.id} ${o.cust} ${o.phone} ${o.ch} ${o.trk || ""} ${o.courier || ""}`.toLowerCase().includes(q);
    const matchCh = ORD_CH === "ALL" || o.ch === ORD_CH;
    const matchPay = ORD_PAY === "ALL" || o.pay === ORD_PAY;
    return matchQ && matchCh && matchPay;
  }).sort((a, b) => b.dbId - a.dbId);

  const validSet = new Set(S.O.map((o) => o.id));
  [...SEL_ORD].forEach((c) => { if (!validSet.has(c)) SEL_ORD.delete(c); });

  const allCodes = L.map((o) => o.id);
  const allChecked = allCodes.length > 0 && allCodes.every((c) => SEL_ORD.has(c));

  const newCnt = S.O.filter((o) => o.st <= 1).length;
  const packCnt = S.O.filter((o) => o.st === 2).length;
  const transitCnt = S.O.filter((o) => o.st === 3).length;
  const delivCnt = S.O.filter((o) => o.st === 4).length;

  const card = (o) =>
    `<div class="oc" data-flip-id="${E(o.id)}" draggable="true" ondragstart="onCardDragStart(event,'${E(o.id)}')" ondragend="onCardDragEnd(event)" onclick="invM('${E(o.id)}')">` +
      `<div class="oc-head">` +
        `<span class="oc-id">${E(o.id)}</span>` +
        `<span class="meta-tag">${E(o.ch)}</span>` +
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
        `<select class="mvs" aria-label="Change status for ${E(o.id)}" onchange="mv('${E(o.id)}',+this.value)">${ST.map((s, idx) => `<option value="${idx}" ${idx === o.st ? "selected" : ""}>${s}</option>`).join("")}</select>` +
      `</div>` +
    `</div>`;

  const stageBar =
    `<div class="kan-stage-bar" id="kanStageBar" role="tablist" aria-label="Order stages">` +
      ST.map((s, i) => {
        const cnt = L.filter((o) => o.st === i).length;
        return `<button type="button" class="kan-stage-pill${i === 0 ? " on" : ""}" data-stage="${i}" onclick="scrollKanToStage(${i})">${s}<em>${cnt}</em></button>`;
      }).join("") +
    `</div>`;

  const kan = stageBar + `<div class="kan" id="ordersKan">${ST.map((s, i) => {
    const colItems = L.filter((o) => o.st === i);
    const colVal = colItems.reduce((sum, o) => sum + ot(o), 0);
    return (
      `<div class="g col" data-stage="${i}" ondragover="event.preventDefault();this.classList.add('ov')" ondragleave="this.classList.remove('ov')" ondrop="onColDrop(event,this,${i})">` +
        `<h4><span>${s}</span><span class="pill">${colItems.length}</span></h4>` +
        (colVal ? `<div class="mu" style="font-size:11px;margin:-4px 4px 4px;font-weight:600">${fm(colVal)}</div>` : "") +
        (colItems.map(card).join("") || `<div class="col-empty">Drop orders here</div>`) +
      `</div>`
    );
  }).join("")}</div>`;

  const tb = `<div class="g card sc" style="padding:8px 12px"><table class="inv-tbl"><thead><tr>` +
    `<th style="width:36px"><input type="checkbox" aria-label="Select all orders" style="width:17px;height:17px;cursor:pointer" ${allChecked ? "checked" : ""} onchange="tgAllOrd(this.checked,${E(JSON.stringify(allCodes))})"></th>` +
    `<th>Order</th><th>Customer</th><th>Channel</th><th class="num">Total</th><th>Payment</th><th>Courier / Waybill</th><th>Status</th><th class="num">Notify</th>` +
    `</tr></thead><tbody>${
      L.map((o) => {
        const waUrl = buildStatusWhatsAppUrl(o, o.st);
        const sentInv = typeof isInvoiceSent === "function" && isInvoiceSent(o.id);
        const checked = SEL_ORD.has(o.id);
        return (
          `<tr class="${checked ? "row-sel" : ""}">` +
            `<td><input type="checkbox" aria-label="Select ${E(o.id)}" style="width:17px;height:17px;cursor:pointer" ${checked ? "checked" : ""} onchange="tgOrdSel('${E(o.id)}',this.checked)"></td>` +
            `<td><a class="mono-code" style="cursor:pointer;color:var(--ac);font-weight:600" onclick="invM('${E(o.id)}')">${E(o.id)}</a><div class="mu" style="font-size:11px">${o.date}</div></td>` +
            `<td><b>${E(o.cust)}</b><br><small class="mu">${E(o.phone)}</small></td>` +
            `<td><span class="meta-tag">${E(o.ch)}</span></td>` +
            `<td class="num"><b>${fm(ot(o))}</b></td>` +
            `<td>${E(o.pay)}<br><small class="mu">${E(pay(o))}</small></td>` +
            `<td>${E(o.courier)}<br><small class="mu mono-code">${E(o.trk) || "—"}</small></td>` +
            `<td><select onchange="mv('${E(o.id)}',+this.value)">${ST.map((s, i) => `<option value="${i}" ${i === o.st ? "selected" : ""}>${s}</option>`).join("")}</select></td>` +
            `<td class="num">${
              !sentInv
                ? `<button type="button" class="btn sm s" onclick="shareInvoiceImage('${E(o.id)}')">Send Invoice</button>`
                : waUrl
                  ? `<a class="btn sm s" target="_blank" rel="noopener" href="${waUrl}">WhatsApp</a>`
                  : `<span class="mu">—</span>`
            }</td>` +
          `</tr>`
        );
      }).join("") || `<tr><td colspan="9" class="mu" style="padding:24px;text-align:center">No orders match your filters.</td></tr>`
    }</tbody></table></div>`;

  const bulkDock =
    `<div class="bulk-dock${SEL_ORD.size ? " on" : ""}" role="region" aria-label="Bulk order actions" aria-live="polite">` +
      `<span class="bulk-count"><b>${SEL_ORD.size}</b> selected · ${Math.ceil(SEL_ORD.size / 2)} A4</span>` +
      `<div class="bulk-acts">` +
        `<button type="button" class="btn sm" onclick="printBulkLabels([...SEL_ORD])">Print Labels (2/A4)</button>` +
        `<button type="button" class="btn sm s" onclick="downloadBulkLabels([...SEL_ORD])">Save Labels</button>` +
        `<button type="button" class="btn sm s" onclick="exportCourierCsv([...SEL_ORD])">Courier CSV</button>` +
        `<button type="button" class="btn sm s" onclick="clearOrdSelection()" aria-label="Clear selection">✕</button>` +
      `</div>` +
    `</div>`;

  return (
    `<div class="grid k4">` +
      kpi("To Pack", newCnt, newCnt ? "wn" : "ok", "New & Confirmed") +
      kpi("Ready for Courier", packCnt, "", "Packed stage") +
      kpi("In Transit", transitCnt, "", "Dispatched orders") +
      kpi("Delivered", delivCnt, "ok", `${S.O.length} total orders`) +
    `</div>` +

    `<div class="g inv-shell">` +
      `<div class="inv-tier1">` +
        `<div class="inv-tier1-l">` +
          `<span class="tabs"><span class="${OV === "kan" ? "on" : ""}" onclick="switchOrdersView('kan')">Board</span><span class="${OV !== "kan" ? "on" : ""}" onclick="switchOrdersView('list')">List &amp; Bulk</span></span>` +
          `<span class="inv-count">${L.length} order${L.length === 1 ? "" : "s"}</span>` +
        `</div>` +
        `<div class="inv-tier1-r">` +
          `<button type="button" class="btn sm s" onclick="selectPackedOrders()">Packed</button>` +
          `<a class="btn sm s" href="/track" target="_blank" rel="noopener">Tracker ↗</a>` +
          `<button type="button" class="btn sm" onclick="ordM()">+ Order</button>` +
        `</div>` +
      `</div>` +
      `<div class="inv-tier2">` +
        `<div class="chip-row">${["ALL", ...CH].map((c) => `<button type="button" class="chip ${ORD_CH === c ? "on" : ""}" onclick="ORD_CH='${c}';draw()">${c === "ALL" ? "All Channels" : c}</button>`).join("")}</div>` +
        `<div class="inv-tier2-selects single">` +
          `<select onchange="ORD_PAY=this.value;draw()" aria-label="Filter by payment method">` +
            `<option value="ALL" ${ORD_PAY === "ALL" ? "selected" : ""}>All Payments</option>` +
            `<option value="COD" ${ORD_PAY === "COD" ? "selected" : ""}>COD</option>` +
            `<option value="Bank Transfer" ${ORD_PAY === "Bank Transfer" ? "selected" : ""}>Bank Transfer</option>` +
            `<option value="Card/BNPL" ${ORD_PAY === "Card/BNPL" ? "selected" : ""}>Card / BNPL</option>` +
          `</select>` +
        `</div>` +
      `</div>` +
    `</div>` +

    (OV === "kan" ? kan : tb) +
    bulkDock
  );
}

function scrollKanToStage(stageIdx) {
  const kan = document.getElementById("ordersKan");
  if (!kan) return;
  const col = kan.querySelector(`.col[data-stage="${stageIdx}"]`);
  if (!col) return;
  const targetLeft = col.offsetLeft - (kan.clientWidth - col.offsetWidth) / 2;
  kan.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
  updateKanStageActive(stageIdx);
}

function updateKanStageActive(stageIdx) {
  const bar = document.getElementById("kanStageBar");
  if (!bar) return;
  bar.querySelectorAll(".kan-stage-pill").forEach((pill) => {
    const isOn = Number(pill.dataset.stage) === stageIdx;
    pill.classList.toggle("on", isOn);
    if (isOn && pill.scrollIntoView) {
      pill.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  });
}

function bindKanbanSnapSync() {
  const kan = document.getElementById("ordersKan");
  if (!kan || kan.dataset.snapBound === "1") return;
  kan.dataset.snapBound = "1";
  let raf = 0;
  kan.addEventListener("scroll", () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const centerX = kan.scrollLeft + kan.clientWidth / 2;
      let bestStage = 0;
      let bestDist = Infinity;
      kan.querySelectorAll(".col[data-stage]").forEach((col) => {
        const colCenter = col.offsetLeft + col.offsetWidth / 2;
        const d = Math.abs(colCenter - centerX);
        if (d < bestDist) {
          bestDist = d;
          bestStage = Number(col.dataset.stage);
        }
      });
      updateKanStageActive(bestStage);
    });
  }, { passive: true });
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && SEL_ORD.size && !$("#m")?.classList.contains("on")) {
    clearOrdSelection();
  }
});

initPage(renderOrders, () => {
  MVMotion.syncTabGliders();
  bindKanbanSnapSync();
});