let VM = "grid";
let SA = false;
let INV_CAT = "ALL";
let INV_ST = "ALL";

function setInvCat(cat) {
  INV_CAT = cat;
  draw();
}

function quickRestock(e, id) {
  e.stopPropagation();
  stkM();
  const sel = $("#r1");
  if (sel) {
    sel.value = String(id);
    rf();
  }
}

function clearInvFilters() {
  INV_CAT = "ALL";
  INV_ST = "ALL";
  if ($("#q")) $("#q").value = "";
  draw();
}

function renderInventory() {
  const adm = isAdmin();
  const q = qv();
  const pool = S.P.filter((p) => !p.arch !== SA);

  const active = S.P.filter((p) => !p.arch);
  const totalUnits = active.reduce((s, p) => s + tot(p), 0);
  const retailVal = active.reduce((s, p) => s + tot(p) * p.price, 0);
  const costVal = active.reduce((s, p) => s + tot(p) * p.cost, 0);
  const lowCount = active.filter((p) => pst(p)[1] === "wn").length;
  const outCount = active.filter((p) => pst(p)[1] === "er").length;

  const cats = ["ALL", ...new Set(pool.map((p) => p.cat || "General"))];
  if (!cats.includes(INV_CAT)) INV_CAT = "ALL";

  const L = pool.filter((p) => {
    const matchQ = (p.name + " " + p.sku + " " + p.cat + " " + (p.cols || []).join(" ")).toLowerCase().includes(q);
    const matchCat = INV_CAT === "ALL" || (p.cat || "General") === INV_CAT;
    const stCode = pst(p)[1];
    const matchSt =
      INV_ST === "ALL" ||
      (INV_ST === "ok" && stCode === "ok") ||
      (INV_ST === "wn" && stCode === "wn") ||
      (INV_ST === "er" && stCode === "er");
    return matchQ && matchCat && matchSt;
  });

  const mg = (p) => (p.price ? (((p.price - p.cost) / p.price) * 100).toFixed(0) + "%" : "0%");

  const emptyHtml = pool.length === 0
    ? `<div class="g empty-state">
         <div class="empty-ico">
           <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
             <path d="M8 3 3 6l2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 0 1-8 0z"/>
           </svg>
         </div>
         <h3>${SA ? "No archived products" : "Your catalog is ready"}</h3>
         <p>${SA ? "Archived styles will appear here whenever you pause or retire a collection." : "Add your first Mivora piece with colorways, sizes, pricing, and product photos to start tracking stock."}</p>
         ${SA ? `<button class="btn s" onclick="SA=false;draw()">Back to Active Catalog</button>` : `<button class="btn" onclick="prdM()">+ Add Your First Product</button>`}
       </div>`
    : `<div class="g empty-state">
         <div class="empty-ico">
           <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
             <circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>
           </svg>
         </div>
         <h3>No matching styles</h3>
         <p>Try adjusting your search query, category filter, or stock status filter.</p>
         <button class="btn s" onclick="clearInvFilters()">Clear Filters</button>
       </div>`;

  const renderCard = (p) => {
    const [stLabel, stCls] = pst(p);
    const units = tot(p);
    const cap = Math.max(p.thr * 3, units, 10);
    const pct = Math.min(100, Math.round((units / cap) * 100));
    const media = p.img ? `<img src="${E(p.img)}" alt="${E(p.name)}">` : `<span>${E(p.name.split(" ")[0])}</span>`;
    const bgStyle = p.img ? "" : `background:linear-gradient(135deg,${CL[p.cols[0]] || "#6A040F"},${CL[p.cols[1]] || "#2a1020"})`;

    return (
      `<div class="g pcard" onclick="mxM(${p.id})">` +
      `<div class="pcard-media" style="${bgStyle}">${media}<span class="pcard-sku">${E(p.sku)}</span><span class="pcard-st ${stCls}">${stLabel}</span></div>` +
      `<div class="pcard-body">` +
      `<div class="pcard-cat">${E(p.cat)}</div>` +
      `<div class="pcard-title">${E(p.name)}</div>` +
      `<div class="swatches">${(p.cols || []).slice(0, 6).map((c) => `<i class="sw" title="${E(c)}" style="background:${CL[c] || "#888"}"></i>`).join("")}<small class="mu" style="margin-left:auto">${(p.cols || []).length} color(s)</small></div>` +
      `<div class="pcard-price-row"><span class="pcard-price">${fm(p.price)}</span>${adm ? `<span class="pill ok">${mg(p)} margin</span>` : ""}</div>` +
      `<div style="margin-top:4px"><div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px"><span class="mu">Stock level</span><b>${units} units</b></div><div class="bar"><i style="width:${pct}%"></i></div></div>` +
      `</div>` +
      `<div class="pcard-foot">` +
      `<button class="btn sm s" onclick="event.stopPropagation();mxM(${p.id})">Edit Matrix</button>` +
      `<button class="btn sm" onclick="quickRestock(event,${p.id})">+ Restock</button>` +
      `</div></div>`
    );
  };

  const gridHtml = `<div class="pg">${L.length ? L.map(renderCard).join("") : emptyHtml}</div>`;

  const tableHtml = L.length
    ? `<div class="g card sc"><table><tr><th>Product<th>SKU<th>Category<th>Colors${adm ? "<th>Cost" : ""}<th>Price${adm ? "<th>Margin" : ""}<th>Stock<th>Status<th>Action</tr>${L.map((p) => {
        const [stLabel, stCls] = pst(p);
        return (
          `<tr onclick="mxM(${p.id})" style="cursor:pointer">` +
          `<td><div style="display:flex;align-items:center;gap:10px">${p.img ? `<img src="${E(p.img)}" style="width:34px;height:34px;object-fit:cover;border-radius:8px;flex-shrink:0">` : `<span style="width:34px;height:34px;border-radius:8px;background:linear-gradient(135deg,${CL[p.cols[0]] || "#6A040F"},#2a1020);display:grid;place-items:center;color:#fff;font-family:'Pinyon Script',cursive;font-size:18px;flex-shrink:0">${E(p.name[0])}</span>`}<b>${E(p.name)}</b></div>` +
          `<td><span class="mu">${E(p.sku)}</span>` +
          `<td>${E(p.cat)}` +
          `<td><div class="swatches">${(p.cols || []).map((c) => `<i class="sw" title="${E(c)}" style="background:${CL[c] || "#888"}"></i>`).join("")}</div>` +
          (adm ? `<td>${fm(p.cost)}` : "") +
          `<td><b>${fm(p.price)}</b>` +
          (adm ? `<td><span class="pill ok">${mg(p)}</span>` : "") +
          `<td><b>${tot(p)}</b> <small class="mu">/ min ${p.thr}</small>` +
          `<td><span class="pill ${stCls}">${stLabel}</span>` +
          `<td><button class="btn sm s" onclick="quickRestock(event,${p.id})">+ Stock</button></tr>`
        );
      }).join("")}</table></div>`
    : emptyHtml;

  return (
    `<div class="grid k4">` +
    kpi("Active Styles", active.length, "", `${S.P.filter((p) => p.arch).length} archived`) +
    kpi("Total Units in Stock", totalUnits, "", "Across all sizes & colors") +
    kpi("Catalog Retail Value", fm(retailVal), "ok", adm ? `Cost value: ${fm(costVal)}` : "Active inventory value") +
    kpi("Restock Alerts", lowCount + outCount, lowCount + outCount > 0 ? "er" : "ok", `${outCount} out · ${lowCount} low stock`) +
    `</div>` +

    `<div class="g inv-bar">` +
    `<span class="tabs"><span class="${VM === "grid" ? "on" : ""}" onclick="VM='grid';draw()">Grid</span><span class="${VM !== "grid" ? "on" : ""}" onclick="VM='tbl';draw()">Table</span></span>` +
    `<div class="chip-row">${cats.map((c) => `<button type="button" class="chip ${c === INV_CAT ? "on" : ""}" data-cat="${E(c)}" onclick="setInvCat(this.dataset.cat)">${c === "ALL" ? "All Categories" : E(c)}</button>`).join("")}</div>` +
    `<span style="flex:1"></span>` +
    `<select style="width:auto;min-width:130px;padding:6px 10px;font-size:12px" onchange="INV_ST=this.value;draw()">` +
    `<option value="ALL" ${INV_ST === "ALL" ? "selected" : ""}>All Stock Status</option>` +
    `<option value="ok" ${INV_ST === "ok" ? "selected" : ""}>In Stock</option>` +
    `<option value="wn" ${INV_ST === "wn" ? "selected" : ""}>Low Stock</option>` +
    `<option value="er" ${INV_ST === "er" ? "selected" : ""}>Out of Stock</option>` +
    `</select>` +
    `<button class="btn s sm" onclick="SA=!SA;INV_CAT='ALL';draw()">${SA ? "Active Catalog" : "Archived (" + S.P.filter((p) => p.arch).length + ")"}</button>` +
    `<button class="btn s sm" onclick="stkM()">Restock / Adjust</button>` +
    `<button class="btn sm" onclick="prdM()">+ Add Product</button>` +
    `</div>` +

    (VM === "grid" ? gridHtml : tableHtml) +

    `<div class="g card"><h3>Stock Movement Log <small class="mu">Recent 10 changes</small></h3>${
      S.log.length
        ? S.log.slice(0, 10).map(
            (l) =>
              `<div class="log-row">` +
              `<div><b>${E(l.p)}</b> <span class="pill" style="margin-left:4px">${E(l.k)}</span><div class="mu" style="font-size:12px;margin-top:2px">${E(l.n) || "Adjustment"}</div></div>` +
              `<div style="text-align:right"><span class="pill ${l.q > 0 ? "ok" : "er"}">${l.q > 0 ? "+" : ""}${l.q} units</span><div class="mu" style="font-size:11px;margin-top:3px">${l.d}</div></div>` +
              `</div>`
          ).join("")
        : `<p class="mu" style="margin:4px 0">No stock movements recorded yet. Movements will log automatically when you restock or place orders.</p>`
    }</div>`
  );
}

initPage(renderInventory);