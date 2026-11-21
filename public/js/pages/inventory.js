let VM = "grid";
let SA = false;
let INV_CAT = "ALL";
let INV_ST = "ALL";
const CARD_VIEW = {}; // { [prodId]: { color, idx } }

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

function pickCardColor(e, id, color) {
  e.stopPropagation();
  CARD_VIEW[id] = { color, idx: 0 };
  draw();
}

function slideCardPhoto(e, id, dir) {
  e.stopPropagation();
  const p = S.P.find((x) => x.id === id);
  if (!p) return;
  const slides = pSlides(p);
  if (slides.length <= 1) return;

  const cur = CARD_VIEW[id] || { color: slides[0].color, idx: 0 };
  // Find current global index in pSlides
  let gIdx = slides.findIndex((s) => s.color === cur.color && s.url === (pColorImgs(p, cur.color)[cur.idx] || p.img));
  if (gIdx < 0) gIdx = 0;
  const next = slides[(gIdx + dir + slides.length) % slides.length];
  const colorList = pColorImgs(p, next.color);
  const subIdx = Math.max(0, colorList.indexOf(next.url));
  CARD_VIEW[id] = { color: next.color, idx: subIdx };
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
         <p>${SA ? "No archived items." : "Add a product to start managing inventory."}</p>
         ${SA ? `<button class="btn s" onclick="SA=false;draw()">Back to Active Catalog</button>` : `<button class="btn" onclick="prdM()">+ Add Product</button>`}
       </div>`
    : `<div class="g empty-state">
         <h3>No matching styles</h3>
         <p>Try adjusting your search or filters.</p>
         <button class="btn s" onclick="clearInvFilters()">Clear Filters</button>
       </div>`;

  const renderCard = (p) => {
    const [stLabel, stCls] = pst(p);
    const units = tot(p);
    const cap = Math.max(p.thr * 3, units, 10);
    const pct = Math.min(100, Math.round((units / cap) * 100));
    const cols = p.cols || [];
    const slides = pSlides(p);

    const view = CARD_VIEW[p.id];
    const activeColor = view ? view.color : (slides[0]?.color || cols[0] || "");
    const cImgs = pColorImgs(p, activeColor);
    const activeUrl = view
      ? (cImgs[view.idx] || cImgs[0] || (!Object.keys(p.imgs || {}).length ? p.img : ""))
      : (cImgs[0] || p.img || slides[0]?.url || "");

    const media = activeUrl
      ? `<img src="${E(activeUrl)}" alt="${E(p.name)}">`
      : `<span>${E(activeColor || p.name.split(" ")[0])}</span>`;

    const bgStyle = activeUrl
      ? ""
      : `background:linear-gradient(135deg,${colHex(activeColor)},#200d13)`;

    const arrows = slides.length > 1
      ? `<button type="button" class="pcard-nav prev" onclick="slideCardPhoto(event,${p.id},-1)" aria-label="Previous photo">‹</button>` +
        `<button type="button" class="pcard-nav next" onclick="slideCardPhoto(event,${p.id},1)" aria-label="Next photo">›</button>`
      : "";

    return (
      `<div class="g pcard" onclick="mxM(${p.id})">` +
      `<div class="pcard-media" style="${bgStyle}">` +
        `${media}${arrows}` +
        `<span class="pcard-sku">${E(p.sku)}</span>` +
        `<span class="pcard-st ${stCls}">${stLabel}</span>` +
        (activeColor ? `<span class="pcard-col-tag">${E(activeColor)}</span>` : "") +
      `</div>` +
      `<div class="pcard-body">` +
      `<div class="pcard-cat">${E(p.cat)} · ${pSizes(p).join(" / ")}</div>` +
      `<div class="pcard-title">${E(p.name)}</div>` +
      `<div class="swatches">` +
        cols.slice(0, 7).map((c) => {
          const isOn = c === activeColor;
          return `<i class="sw sw-btn ${isOn ? "on" : ""}" title="${E(c)}" style="background:${colHex(c)}" data-c="${E(c)}" onclick="pickCardColor(event,${p.id},this.dataset.c)"></i>`;
        }).join("") +
        `<small class="mu" style="margin-left:auto">${cols.length} color(s)</small>` +
      `</div>` +
      `<div class="pcard-price-row"><span class="pcard-price">${fm(p.price)}</span>${adm ? `<span class="pill ok">${mg(p)} margin</span>` : ""}</div>` +
      `<div style="margin-top:4px"><div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px"><span class="mu">Stock</span><b>${units} units</b></div><div class="bar"><i style="width:${pct}%"></i></div></div>` +
      `</div>` +
      `<div class="pcard-foot">` +
      `<button class="btn sm s" onclick="event.stopPropagation();mxM(${p.id})">Edit / Photos</button>` +
      `<button class="btn sm" onclick="quickRestock(event,${p.id})">+ Restock</button>` +
      `</div></div>`
    );
  };

  const gridHtml = `<div class="pg">${L.length ? L.map(renderCard).join("") : emptyHtml}</div>`;

  const tableHtml = L.length
    ? `<div class="g card sc"><table><tr><th>Product<th>SKU<th>Category<th>Colors<th>Sizes${adm ? "<th>Cost" : ""}<th>Price${adm ? "<th>Margin" : ""}<th>Stock<th>Status<th>Action</tr>${L.map((p) => {
        const [stLabel, stCls] = pst(p);
        const thumb = pSlides(p)[0]?.url || p.img;
        return (
          `<tr onclick="mxM(${p.id})" style="cursor:pointer">` +
          `<td><div style="display:flex;align-items:center;gap:10px">${thumb ? `<img src="${E(thumb)}" style="width:34px;height:34px;object-fit:cover;border-radius:8px;flex-shrink:0">` : `<span style="width:34px;height:34px;border-radius:8px;background:linear-gradient(135deg,${colHex(p.cols[0])},#2a1020);display:grid;place-items:center;color:#fff;font-family:'Pinyon Script',cursive;font-size:18px;flex-shrink:0">${E(p.name[0])}</span>`}<b>${E(p.name)}</b></div>` +
          `<td><span class="mu">${E(p.sku)}</span>` +
          `<td>${E(p.cat)}` +
          `<td><div class="swatches">${(p.cols || []).map((c) => `<i class="sw" title="${E(c)}" style="background:${colHex(c)}"></i>`).join("")}</div>` +
          `<td><small class="mu">${pSizes(p).join(", ")}</small>` +
          (adm ? `<td>${fm(p.cost)}` : "") +
          `<td><b>${fm(p.price)}</b>` +
          (adm ? `<td><span class="pill ok">${mg(p)}</span>` : "") +
          `<td><b>${tot(p)}</b>` +
          `<td><span class="pill ${stCls}">${stLabel}</span>` +
          `<td><button class="btn sm s" onclick="quickRestock(event,${p.id})">+ Stock</button></tr>`
        );
      }).join("")}</table></div>`
    : emptyHtml;

  return (
    `<div class="grid k4">` +
    kpi("Active Styles", active.length) +
    kpi("Units in Stock", totalUnits) +
    kpi("Retail Value", fm(retailVal), "ok", adm ? `Cost: ${fm(costVal)}` : "") +
    kpi("Restock Alerts", lowCount + outCount, lowCount + outCount > 0 ? "er" : "ok") +
    `</div>` +

    `<div class="g inv-bar">` +
    `<span class="tabs"><span class="${VM === "grid" ? "on" : ""}" onclick="VM='grid';draw()">Grid</span><span class="${VM !== "grid" ? "on" : ""}" onclick="VM='tbl';draw()">Table</span></span>` +
    `<div class="chip-row">${cats.map((c) => `<button type="button" class="chip ${c === INV_CAT ? "on" : ""}" data-cat="${E(c)}" onclick="setInvCat(this.dataset.cat)">${c === "ALL" ? "All Categories" : E(c)}</button>`).join("")}</div>` +
    `<span style="flex:1"></span>` +
    `<select onchange="INV_ST=this.value;draw()">` +
    `<option value="ALL" ${INV_ST === "ALL" ? "selected" : ""}>All Stock Status</option>` +
    `<option value="ok" ${INV_ST === "ok" ? "selected" : ""}>In Stock</option>` +
    `<option value="wn" ${INV_ST === "wn" ? "selected" : ""}>Low Stock</option>` +
    `<option value="er" ${INV_ST === "er" ? "selected" : ""}>Out of Stock</option>` +
    `</select>` +
    `<button class="btn s sm" onclick="SA=!SA;INV_CAT='ALL';draw()">${SA ? "Active Catalog" : "Archived (" + S.P.filter((p) => p.arch).length + ")"}</button>` +
    `<button class="btn s sm" onclick="stkM()">Restock</button>` +
    `<button class="btn sm" onclick="prdM()">+ Add Product</button>` +
    `</div>` +

    (VM === "grid" ? gridHtml : tableHtml) +

    `<div class="g card"><h3>Stock Movements</h3>${
      S.log.length
        ? S.log.slice(0, 10).map(
            (l) =>
              `<div class="log-row">` +
              `<div><b>${E(l.p)}</b> <span class="pill" style="margin-left:4px">${E(l.k)}</span><div class="mu" style="font-size:12px;margin-top:2px">${E(l.n) || "Adjustment"}</div></div>` +
              `<div style="text-align:right"><span class="pill ${l.q > 0 ? "ok" : "er"}">${l.q > 0 ? "+" : ""}${l.q} units</span><div class="mu" style="font-size:11px;margin-top:3px">${l.d}</div></div>` +
              `</div>`
          ).join("")
        : `<p class="mu" style="margin:4px 0">No stock movements recorded.</p>`
    }</div>`
  );
}

initPage(renderInventory);