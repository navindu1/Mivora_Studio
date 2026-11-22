// Mivora Studio v5.1 — Executive Orders Board, Smart 1st-Invoice -> Text Flow & Bulk Print Dock

let OV = "kan";
let ORD_CH = "ALL";
let ORD_PAY = "ALL";
let SHOW_CLOSED = false;
const SEL_ORD = new Set();

function switchOrdersView(mode) {
  if (OV === mode) return;
  if (window.MVMotion) {
    MVMotion.transition(() => {
      OV = mode;
      draw();
    });
  } else {
    OV = mode;
    draw();
  }
}

function toggleClosedCols() {
  if (window.MVMotion) {
    MVMotion.transition(() => {
      SHOW_CLOSED = !SHOW_CLOSED;
      draw();
    });
  } else {
    SHOW_CLOSED = !SHOW_CLOSED;
    draw();
  }
}

function clearOrdFilters() {
  ORD_CH = "ALL";
  ORD_PAY = "ALL";
  if ($("#q")) $("#q").value = "";
  draw();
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
  const rects = window.MVMotion ? MVMotion.captureRects(".oc", "data-flip-id") : null;
  await mv(code, targetStatus);
  if (window.MVMotion && rects) MVMotion.playFlip(rects, ".oc", "data-flip-id");
}

function renderOrderNotifyAction(o, compact = false) {
  if (o.st >= 5) return `<span class="mu" style="font-size:11px">—</span>`;
  const needInv = typeof needsInitialInvoice === "function" ? needsInitialInvoice(o) : false;
  const waUrl = buildStatusWhatsAppUrl(o, o.st);

  if (needInv) {
    return (
      `<button type="button" class="oc-notify-btn is-inv${compact ? " is-compact" : ""}" ` +
        `title="1st send: Share Mivora Invoice (next updates will send as WhatsApp text)" ` +
        `onclick="event.stopPropagation();shareInvoiceImage('${E(o.id)}')">` +
        `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>` +
        `<span>${compact ? "Invoice" : "Send Invoice"}</span>` +
      `</button>`
    );
  }

  if (waUrl) {
    return (
      `<a class="oc-notify-btn is-wa${compact ? " is-compact" : ""}" target="_blank" rel="noopener" href="${waUrl}" ` +
        `title="Send WhatsApp text update for ${E(ST[o.st])}" ` +
        `onclick="event.stopPropagation()">` +
        `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>` +
        `<span>${compact ? "WhatsApp" : "WhatsApp Text"}</span>` +
      `</a>`
    );
  }

  return `<span class="mu" style="font-size:11px">—</span>`;
}

function renderOrders() {
  const q = qv();
  const L = S.O.filter((o) => {
    const matchQ = `${o.id} ${o.cust} ${o.phone} ${o.ch} ${o.trk || ""} ${o.courier || ""} ${o.addr || ""}`.toLowerCase().includes(q);
    const matchCh = ORD_CH === "ALL" || o.ch === ORD_CH;
    const matchPay = ORD_PAY === "ALL" || o.pay === ORD_PAY;
    return matchQ && matchCh && matchPay;
  }).sort((a, b) => b.dbId - a.dbId);

  const validSet = new Set(S.O.map((o) => o.id));
  [...SEL_ORD].forEach((c) => { if (!validSet.has(c)) SEL_ORD.delete(c); });

  const allCodes = L.map((o) => o.id);
  const allChecked = allCodes.length > 0 && allCodes.every((c) => SEL_ORD.has(c));

  const newList = S.O.filter((o) => o.st <= 1);
  const packList = S.O.filter((o) => o.st === 2);
  const transitList = S.O.filter((o) => o.st === 3);
  const delivList = S.O.filter((o) => o.st === 4);
  const closedCnt = S.O.filter((o) => o.st >= 5).length;

  const chCounts = { ALL: S.O.length };
  CH.forEach((c) => { chCounts[c] = S.O.filter((o) => o.ch === c).length; });

  const hasFilters = ORD_CH !== "ALL" || ORD_PAY !== "ALL" || Boolean(q);
  const visibleVal = L.filter((o) => o.st < 5).reduce((s, o) => s + ot(o), 0);

  const stageIndices = SHOW_CLOSED ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4];

  const card = (o) => {
    const city = (o.addr || "").split(",")[0]?.trim() || "";
    const shownItems = o.items.slice(0, 2);
    const extraCount = o.items.length - shownItems.length;
    const needInv = typeof needsInitialInvoice === "function" ? needsInitialInvoice(o) : false;

    return (
      `<div class="oc" data-flip-id="${E(o.id)}" draggable="true" ondragstart="onCardDragStart(event,'${E(o.id)}')" ondragend="onCardDragEnd(event)" onclick="invM('${E(o.id)}')">` +
        `<div class="oc-head">` +
          `<div class="oc-id-grp">` +
            `<span class="oc-id">${E(o.id)}</span>` +
            `<span class="oc-date">${E(o.date.slice(5))}</span>` +
          `</div>` +
          `<span class="meta-tag">${E(o.ch)}</span>` +
        `</div>` +

        `<div class="oc-body">` +
          `<div class="oc-cust">${E(o.cust)}</div>` +
          `<div class="oc-sub">${E(o.phone)}${city ? ` · ${E(city)}` : ""}</div>` +
          `<div class="oc-items">` +
            shownItems.map((i) => `<div class="oc-item-line"><span>${E(i.name || pr(i.p).name)}</span><small>${E(i.s)}/${E(i.c)} ×${i.q}</small></div>`).join("") +
            (extraCount > 0 ? `<div class="oc-more">+${extraCount} more item${extraCount === 1 ? "" : "s"}</div>` : "") +
          `</div>` +
        `</div>` +

        `<div class="oc-meta">` +
          `<span class="oc-price">${fm(ot(o))}</span>` +
          `<div class="oc-badges">` +
            (!needInv && o.st < 5 ? `<span class="inv-done-tag" title="Invoice sent · Text updates active">✓ Inv</span>` : "") +
            `<span class="pill ${o.pay === "COD" ? "wn" : "ok"}">${E(o.pay)}</span>` +
          `</div>` +
        `</div>` +

        (o.trk ? `<div class="oc-trk-strip"><span>${E(o.courier)}</span><span class="mono-code">${E(o.trk)}</span></div>` : "") +

        `<div class="oc-foot" onclick="event.stopPropagation()">` +
          `<div class="oc-foot-row">` +
            `<select class="mvs" aria-label="Change status for ${E(o.id)}" onchange="mv('${E(o.id)}',+this.value)">${ST.map((s, idx) => `<option value="${idx}" ${idx === o.st ? "selected" : ""}>${s}</option>`).join("")}</select>` +
            renderOrderNotifyAction(o, true) +
          `</div>` +
        `</div>` +
      `</div>`
    );
  };

  const stageBar =
    `<div class="kan-stage-bar" id="kanStageBar" role="tablist" aria-label="Order stages">` +
      stageIndices.map((i, idx) => {
        const cnt = L.filter((o) => o.st === i).length;
        return `<button type="button" class="kan-stage-pill${idx === 0 ? " on" : ""}" data-stage="${i}" onclick="scrollKanToStage(${i})">${ST[i]}<em>${cnt}</em></button>`;
      }).join("") +
    `</div>`;

  const kan =
    stageBar +
    `<div class="kan${!SHOW_CLOSED ? " is-5col" : ""}" id="ordersKan">` +
      stageIndices.map((i) => {
        const s = ST[i];
        const colItems = L.filter((o) => o.st === i);
        const colVal = colItems.reduce((sum, o) => sum + ot(o), 0);
        return (
          `<div class="g col" data-stage="${i}" ondragover="event.preventDefault();this.classList.add('ov')" ondragleave="this.classList.remove('ov')" ondrop="onColDrop(event,this,${i})">` +
            `<div class="col-head">` +
              `<h4><span>${s}</span><span class="pill">${colItems.length}</span></h4>` +
              `<div class="col-sub">${colVal ? fm(colVal) : "—"}</div>` +
            `</div>` +
            `<div class="col-body">${colItems.map(card).join("") || `<div class="col-empty">Drop orders here</div>`}</div>` +
          `</div>`
        );
      }).join("") +
    `</div>`;

  const tb =
    `<div class="g card sc ord-list-card" style="padding:8px 12px">` +
      `<table class="inv-tbl ord-tbl">` +
        `<thead><tr>` +
          `<th class="chk-col"><input type="checkbox" aria-label="Select all orders" ${allChecked ? "checked" : ""} onchange="tgAllOrd(this.checked,${E(JSON.stringify(allCodes))})"></th>` +
          `<th>Order</th><th>Customer</th><th>Channel</th><th class="num">Total</th><th>Payment</th><th>Courier / Waybill</th><th>Status</th><th class="num">Notify</th>` +
        `</tr></thead>` +
        `<tbody>${
          L.map((o) => {
            const checked = SEL_ORD.has(o.id);
            const needInv = typeof needsInitialInvoice === "function" ? needsInitialInvoice(o) : false;
            return (
              `<tr class="${checked ? "row-sel" : ""}">` +
                `<td class="chk-cell">` +
                  `<label class="ord-chk-wrap">` +
                    `<input type="checkbox" aria-label="Select ${E(o.id)}" ${checked ? "checked" : ""} onchange="tgOrdSel('${E(o.id)}',this.checked)">` +
                    `<span class="ord-chk-mob-id" onclick="event.preventDefault();invM('${E(o.id)}')">${E(o.id)}</span>` +
                    `<span class="pill ord-chk-mob-st ${o.st === 4 ? "ok" : o.st >= 5 ? "er" : ""}">${ST[o.st]}</span>` +
                  `</label>` +
                `</td>` +
                `<td class="ord-id-col"><a class="mono-code" style="cursor:pointer;color:var(--ac);font-weight:700" onclick="invM('${E(o.id)}')">${E(o.id)}</a><div class="mu" style="font-size:11px">${o.date}</div></td>` +
                `<td><b>${E(o.cust)}</b><br><small class="mu">${E(o.phone)}</small></td>` +
                `<td><span class="meta-tag">${E(o.ch)}</span></td>` +
                `<td class="num"><b>${fm(ot(o))}</b></td>` +
                `<td><span class="pill ${o.pay === "COD" ? "wn" : "ok"}">${E(o.pay)}</span><div class="mu" style="font-size:11px;margin-top:2px">${E(pay(o))}</div></td>` +
                `<td>${E(o.courier)}<br><small class="mu mono-code">${E(o.trk) || "—"}</small></td>` +
                `<td><select onchange="mv('${E(o.id)}',+this.value)">${ST.map((s, i) => `<option value="${i}" ${i === o.st ? "selected" : ""}>${s}</option>`).join("")}</select></td>` +
                `<td class="num">` +
                  `<div class="ord-notify-cell">` +
                    renderOrderNotifyAction(o, false) +
                    (!needInv && o.st < 5 ? `<small class="mu" style="font-size:10px">✓ Invoice sent</small>` : "") +
                  `</div>` +
                `</td>` +
              `</tr>`
            );
          }).join("") ||
          `<tr><td colspan="9"><div class="ord-empty-inline"><b>No matching orders</b><p class="mu">Try clearing your filters or add a new order.</p>${hasFilters ? `<button type="button" class="btn sm s" onclick="clearOrdFilters()">Reset Filters</button>` : `<button type="button" class="btn sm" onclick="ordM()">+ New Order</button>`}</div></td></tr>`
        }</tbody>` +
      `</table>` +
    `</div>`;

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
      kpi("To Pack", newList.length, newList.length ? "wn" : "ok", newList.length ? fm(newList.reduce((s, o) => s + ot(o), 0)) + " active" : "All caught up") +
      kpi("Ready for Courier", packList.length, "", packList.length ? "Ready for bulk label print" : "No packed orders") +
      kpi("In Transit", transitList.length, "", `${transitList.filter(cod).length} COD with courier`) +
      kpi("Delivered", delivList.length, "ok", `${S.O.length} total · ${closedCnt} closed`) +
    `</div>` +

    `<div class="g inv-shell">` +
      `<div class="inv-tier1">` +
        `<div class="inv-tier1-l">` +
          `<span class="tabs"><span class="${OV === "kan" ? "on" : ""}" onclick="switchOrdersView('kan')">Board</span><span class="${OV !== "kan" ? "on" : ""}" onclick="switchOrdersView('list')">List &amp; Bulk</span></span>` +
          `<span class="inv-count">${L.length} order${L.length === 1 ? "" : "s"}${visibleVal ? ` · ${fm(visibleVal)}` : ""}</span>` +
        `</div>` +
        `<div class="inv-tier1-r">` +
          (OV === "kan"
            ? `<button type="button" class="btn sm ${SHOW_CLOSED ? "" : "s"}" onclick="toggleClosedCols()">${SHOW_CLOSED ? "Hide Closed" : `Closed (${closedCnt})`}</button>`
            : "") +
          `<button type="button" class="btn sm s" onclick="selectPackedOrders()">Packed (${packList.length})</button>` +
          `<a class="btn sm s" href="/track" target="_blank" rel="noopener">Tracker ↗</a>` +
          `<button type="button" class="btn sm" onclick="ordM()">+ New Order</button>` +
        `</div>` +
      `</div>` +
      `<div class="inv-tier2">` +
        `<div class="chip-row">${["ALL", ...CH].map((c) => `<button type="button" class="chip ${ORD_CH === c ? "on" : ""}" onclick="ORD_CH='${c}';draw()">${c === "ALL" ? "All Channels" : c}<em>${chCounts[c] || 0}</em></button>`).join("")}</div>` +
        `<div class="inv-tier2-selects${hasFilters ? "" : " single"}">` +
          `<select onchange="ORD_PAY=this.value;draw()" aria-label="Filter by payment method">` +
            `<option value="ALL" ${ORD_PAY === "ALL" ? "selected" : ""}>All Payments</option>` +
            `<option value="COD" ${ORD_PAY === "COD" ? "selected" : ""}>COD</option>` +
            `<option value="Bank Transfer" ${ORD_PAY === "Bank Transfer" ? "selected" : ""}>Bank Transfer</option>` +
            `<option value="Card/BNPL" ${ORD_PAY === "Card/BNPL" ? "selected" : ""}>Card / BNPL</option>` +
          `</select>` +
          (hasFilters ? `<button type="button" class="btn sm s" onclick="clearOrdFilters()">Clear</button>` : "") +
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
  if (window.MVMotion) MVMotion.syncTabGliders();
  bindKanbanSnapSync();
});
