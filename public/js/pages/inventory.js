// Mivora Studio v5.1 - Editorial Apparel Inventory Catalog (Zero-Flash In-Place Photo/Swatch Switching)

let VM = "grid";
let SA = false;
let INV_CAT = "ALL";
let INV_ST = "ALL";
let INV_SORT = "newest";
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
  INV_SORT = "newest";
  if ($("#q")) $("#q").value = "";
  draw();
}

function updateProductCardMedia(id) {
  const p = S.P.find((x) => x.id === id);
  const card = document.querySelector(`.pcard[data-pid="${id}"]`);
  if (!p || !card) return draw();

  const cols = p.cols || [];
  const slides = pSlides(p);
  const view = CARD_VIEW[id];
  const activeColor = view && cols.includes(view.color) ? view.color : (slides[0]?.color || cols[0] || "");
  const cImgs = pColorImgs(p, activeColor);
  const activeUrl = view
    ? (cImgs[view.idx] || cImgs[0] || (!Object.keys(p.imgs || {}).length ? p.img : ""))
    : (cImgs[0] || p.img || slides[0]?.url || "");

  const mediaBox = card.querySelector(".pcard-media");
  if (mediaBox) {
    mediaBox.style.background = activeUrl ? "" : `linear-gradient(145deg,${colHex(activeColor)},#1e0b11)`;

    const existingImg = mediaBox.querySelector("img");
    const existingFb = mediaBox.querySelector(".pcard-fallback");

    if (activeUrl) {
      if (existingFb) existingFb.remove();
      if (existingImg) {
        if (existingImg.getAttribute("src") !== activeUrl) {
          existingImg.classList.add("is-fading");
          const finishFade = () => existingImg.classList.remove("is-fading");
          existingImg.onload = finishFade;
          existingImg.onerror = finishFade;
          existingImg.src = activeUrl;
          if (existingImg.complete) requestAnimationFrame(finishFade);
        }
      } else {
        const img = document.createElement("img");
        img.src = activeUrl;
        img.alt = p.name;
        img.loading = "lazy";
        mediaBox.prepend(img);
      }
    } else {
      if (existingImg) existingImg.remove();
      if (existingFb) {
        const sm = existingFb.querySelector("small");
        if (sm) sm.textContent = fmtColor(activeColor);
      } else {
        const fb = document.createElement("div");
        fb.className = "pcard-fallback";
        fb.innerHTML = `<b>${E(p.name.split(" ")[0])}</b><small>${E(fmtColor(activeColor))}</small>`;
        mediaBox.prepend(fb);
      }
    }

    const colTag = mediaBox.querySelector(".pcard-col-tag");
    if (colTag) {
      colTag.textContent = fmtColor(activeColor);
      colTag.style.display = activeColor ? "" : "none";
    }
  }

  // Update active swatch ring on this card only
  card.querySelectorAll(".sw-btn").forEach((sw) => {
    sw.classList.toggle("on", sw.dataset.c === activeColor);
  });
}

function pickCardColor(e, id, color) {
  e.stopPropagation();
  CARD_VIEW[id] = { color, idx: 0 };
  updateProductCardMedia(id);
}

function slideCardPhoto(e, id, dir) {
  e.stopPropagation();
  const p = S.P.find((x) => x.id === id);
  if (!p) return;
  const slides = pSlides(p);
  if (slides.length <= 1) return;

  const cur = CARD_VIEW[id] || { color: slides[0].color, idx: 0 };
  const curImgs = pColorImgs(p, cur.color);
  const curUrl = curImgs[cur.idx] || p.img;
  let gIdx = slides.findIndex((s) => s.color === cur.color && s.url === curUrl);
  if (gIdx < 0) gIdx = 0;
  const next = slides[(gIdx + dir + slides.length) % slides.length];
  const colorList = pColorImgs(p, next.color);
  const subIdx = Math.max(0, colorList.indexOf(next.url));
  CARD_VIEW[id] = { color: next.color, idx: subIdx };
  updateProductCardMedia(id);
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
  const brokenCount = active.filter((p) => brokenSizes(p).length > 0).length;

  const catCounts = { ALL: pool.length };
  pool.forEach((p) => {
    const c = p.cat || "General";
    catCounts[c] = (catCounts[c] || 0) + 1;
  });
  const cats = Object.keys(catCounts);
  if (!cats.includes(INV_CAT)) INV_CAT = "ALL";

  const marginNum = (p) => (p.price ? ((p.price - p.cost) / p.price) * 100 : 0);
  const mg = (p) => Math.round(marginNum(p)) + "%";

  const L = pool
    .filter((p) => {
      const hay = `${p.name} ${p.sku} ${p.cat} ${p.fabric || ""} ${(p.cols || []).join(" ")}`.toLowerCase();
      const matchQ = hay.includes(q);
      const matchCat = INV_CAT === "ALL" || (p.cat || "General") === INV_CAT;
      const stCode = pst(p)[1];
      const matchSt =
        INV_ST === "ALL" ||
        (INV_ST === "ok" && stCode === "ok") ||
        (INV_ST === "wn" && stCode === "wn") ||
        (INV_ST === "er" && stCode === "er") ||
        (INV_ST === "brk" && brokenSizes(p).length > 0);
      return matchQ && matchCat && matchSt;
    })
    .sort((a, b) => {
      if (INV_SORT === "name") return a.name.localeCompare(b.name);
      if (INV_SORT === "stock_asc") return tot(a) - tot(b);
      if (INV_SORT === "stock_desc") return tot(b) - tot(a);
      if (INV_SORT === "price_desc") return b.price - a.price;
      if (INV_SORT === "margin_desc" && adm) return marginNum(b) - marginNum(a);
      return b.id - a.id;
    });

  const hasFilters = INV_CAT !== "ALL" || INV_ST !== "ALL" || Boolean(q);

  const emptyHtml = pool.length === 0
    ? `<div class="g empty-state">
         <div class="empty-ico">
           <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
             <path d="M8 3 3 6l2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 0 1-8 0z"/>
           </svg>
         </div>
         <h3>${SA ? "No archived styles" : "Build your Mivora catalog"}</h3>
         <p>${SA ? "Archived products appear here when retired from active stock." : "Add your first style with colorways, sizes, pricing, and editorial photos."}</p>
         ${SA ? `<button type="button" class="btn s" onclick="SA=false;draw()">Back to Active Catalog</button>` : `<button type="button" class="btn" onclick="prdM()">+ Add Product</button>`}
       </div>`
    : `<div class="g empty-state">
         <h3>No matching styles</h3>
         <p>No products match your current filters.</p>
         <button type="button" class="btn s" onclick="clearInvFilters()">Reset Filters</button>
       </div>`;

  const renderCard = (p) => {
    const [stLabel, stCls] = pst(p);
    const units = tot(p);
    const cap = Math.max(p.thr * 3, units, 10);
    const pct = Math.min(100, Math.round((units / cap) * 100));
    const cols = p.cols || [];
    const slides = pSlides(p);
    const brk = brokenSizes(p);

    const view = CARD_VIEW[p.id];
    const activeColor = view && cols.includes(view.color) ? view.color : (slides[0]?.color || cols[0] || "");
    const cImgs = pColorImgs(p, activeColor);
    const activeUrl = view
      ? (cImgs[view.idx] || cImgs[0] || (!Object.keys(p.imgs || {}).length ? p.img : ""))
      : (cImgs[0] || p.img || slides[0]?.url || "");

    const media = activeUrl
      ? `<img src="${E(activeUrl)}" alt="${E(p.name)}" loading="lazy">`
      : `<div class="pcard-fallback"><b>${E(p.name.split(" ")[0])}</b><small>${E(fmtColor(activeColor))}</small></div>`;

    const bgStyle = activeUrl ? "" : `background:linear-gradient(145deg,${colHex(activeColor)},#1e0b11)`;

    const arrows = slides.length > 1
      ? `<button type="button" class="pcard-nav prev" onclick="slideCardPhoto(event,${p.id},-1)" aria-label="Previous photo">‹</button>` +
        `<button type="button" class="pcard-nav next" onclick="slideCardPhoto(event,${p.id},1)" aria-label="Next photo">›</button>`
      : "";

    return (
      `<div class="g pcard" data-pid="${p.id}" onclick="mxM(${p.id})">` +
        `<div class="pcard-media" style="${bgStyle}">` +
          `${media}${arrows}` +
          `<span class="pcard-sku">${E(p.sku)}</span>` +
          `<span class="pcard-st ${stCls}">${stLabel}</span>` +
          `<span class="pcard-col-tag" style="${activeColor ? "" : "display:none"}">${E(fmtColor(activeColor))}</span>` +
        `</div>` +

        `<div class="pcard-body">` +
          `<div class="pcard-meta">` +
            `<span>${E(p.cat)}</span>` +
            `<span>${E(formatSizeRange(pSizes(p)))}</span>` +
          `</div>` +
          `<div class="pcard-title">${E(p.name)}</div>` +
          (p.fabric ? `<div class="pcard-fabric">${E(p.fabric)}</div>` : "") +

          `<div class="pcard-swatch-row">` +
            `<div class="swatches">` +
              cols.slice(0, 6).map((c) => {
                const isOn = c === activeColor;
                return `<i class="sw sw-btn ${isOn ? "on" : ""}" title="${E(fmtColor(c))}" style="background:${colHex(c)}" data-c="${E(c)}" onclick="pickCardColor(event,${p.id},this.dataset.c)"></i>`;
              }).join("") +
              (cols.length > 6 ? `<small class="mu" style="font-size:11px;font-weight:700">+${cols.length - 6}</small>` : "") +
            `</div>` +
          `</div>` +

          `<div class="pcard-price-row">` +
            `<span class="pcard-price">${fm(p.price)}</span>` +
            (adm ? `<span class="pill ok pcard-mg">${mg(p)} margin</span>` : "") +
          `</div>` +

          `<div class="pcard-stk-box">` +
            `<div class="pcard-stk-head">` +
              `<span class="mu"><b>${units}</b> units</span>` +
              (brk.length ? `<span class="broken-pill" title="Sold-out sizes: ${E(brk.join(", "))}">Out: ${E(brk.slice(0, 2).join(", "))}${brk.length > 2 ? "…" : ""}</span>` : `<span class="mu" style="font-size:10.5px">${cols.length} color${cols.length === 1 ? "" : "s"}</span>`) +
            `</div>` +
            `<div class="bar"><i style="width:${pct}%"></i></div>` +
          `</div>` +
        `</div>` +

        `<div class="pcard-foot">` +
          `<button type="button" class="btn sm s" onclick="event.stopPropagation();mxM(${p.id})">Manage</button>` +
          `<button type="button" class="btn sm" onclick="quickRestock(event,${p.id})">+ Stock</button>` +
        `</div>` +
      `</div>`
    );
  };

  const gridHtml = `<div class="pg">${L.length ? L.map(renderCard).join("") : emptyHtml}</div>`;

  const tableHtml = L.length
    ? `<div class="g card sc" style="padding:8px 12px"><table class="inv-tbl"><thead><tr>` +
      `<th>Product</th><th>SKU</th><th>Category</th><th>Colors</th><th>Sizes</th>` +
      (adm ? `<th class="num">Cost</th>` : "") +
      `<th class="num">Price</th>` +
      (adm ? `<th class="num">Margin</th>` : "") +
      `<th class="num">Stock</th><th>Status</th><th class="num">Action</th>` +
      `</tr></thead><tbody>${L.map((p) => {
        const [stLabel, stCls] = pst(p);
        const thumb = pSlides(p)[0]?.url || p.img;
        const brk = brokenSizes(p);
        return (
          `<tr onclick="mxM(${p.id})" style="cursor:pointer">` +
          `<td><div style="display:flex;align-items:center;gap:10px">${thumb ? `<img src="${E(thumb)}" style="width:36px;height:44px;object-fit:cover;object-position:center 15%;border-radius:8px;flex-shrink:0">` : `<span style="width:36px;height:44px;border-radius:8px;background:linear-gradient(135deg,${colHex(p.cols[0])},#2a1020);display:grid;place-items:center;color:#fff;font-family:'Pinyon Script',cursive;font-size:19px;flex-shrink:0">${E(p.name[0])}</span>`}<div><b>${E(p.name)}</b>${p.fabric ? `<div class="mu" style="font-size:11px">${E(p.fabric)}</div>` : ""}</div></div></td>` +
          `<td><span class="mu">${E(p.sku)}</span></td>` +
          `<td>${E(p.cat)}</td>` +
          `<td><div class="swatches" style="gap:7px;padding:0">${(p.cols || []).slice(0, 5).map((c) => `<i class="sw" style="width:13px;height:13px;background:${colHex(c)}" title="${E(fmtColor(c))}"></i>`).join("")}</div></td>` +
          `<td><small class="mu">${E(formatSizeRange(pSizes(p)))}</small>${brk.length ? `<div><span class="broken-pill">Out: ${E(brk.join(","))}</span></div>` : ""}</td>` +
          (adm ? `<td class="num mu">${fm(p.cost)}</td>` : "") +
          `<td class="num"><b>${fm(p.price)}</b></td>` +
          (adm ? `<td class="num"><span class="pill ok">${mg(p)}</span></td>` : "") +
          `<td class="num"><b>${tot(p)}</b></td>` +
          `<td><span class="pill ${stCls}">${stLabel}</span></td>` +
          `<td class="num"><button type="button" class="btn sm s" onclick="quickRestock(event,${p.id})">+ Stock</button></td>` +
          `</tr>`
        );
      }).join("")}</tbody></table></div>`
    : emptyHtml;

  return (
    `<div class="grid k4">` +
      kpi("Active Styles", active.length, "", `${S.P.filter((p) => p.arch).length} archived`) +
      kpi("Units in Stock", totalUnits, "", brokenCount ? `${brokenCount} broken size run(s)` : "All size runs balanced") +
      kpi("Retail Value", fm(retailVal), "ok", adm ? `Cost: ${fm(costVal)}` : "Active inventory") +
      kpi("Restock Alerts", lowCount + outCount, lowCount + outCount > 0 ? "er" : "ok", `${outCount} out · ${lowCount} low`) +
    `</div>` +

    `<div class="g inv-shell">` +
      `<div class="inv-tier1">` +
        `<div class="inv-tier1-l">` +
          `<span class="tabs"><span class="${VM === "grid" ? "on" : ""}" onclick="VM='grid';draw()">Grid</span><span class="${VM !== "grid" ? "on" : ""}" onclick="VM='tbl';draw()">Table</span></span>` +
          `<select onchange="INV_SORT=this.value;draw()" aria-label="Sort products">` +
            `<option value="newest" ${INV_SORT === "newest" ? "selected" : ""}>Sort: Newest</option>` +
            `<option value="name" ${INV_SORT === "name" ? "selected" : ""}>Sort: Name A–Z</option>` +
            `<option value="stock_asc" ${INV_SORT === "stock_asc" ? "selected" : ""}>Sort: Stock Low → High</option>` +
            `<option value="stock_desc" ${INV_SORT === "stock_desc" ? "selected" : ""}>Sort: Stock High → Low</option>` +
            `<option value="price_desc" ${INV_SORT === "price_desc" ? "selected" : ""}>Sort: Price High → Low</option>` +
            (adm ? `<option value="margin_desc" ${INV_SORT === "margin_desc" ? "selected" : ""}>Sort: Margin High → Low</option>` : "") +
          `</select>` +
          `<span class="inv-count">${L.length} style${L.length === 1 ? "" : "s"}</span>` +
        `</div>` +
        `<div class="inv-tier1-r">` +
          `<button type="button" class="btn s sm" onclick="SA=!SA;INV_CAT='ALL';draw()">${SA ? "Active Catalog" : "Archived (" + S.P.filter((p) => p.arch).length + ")"}</button>` +
          `<button type="button" class="btn s sm" onclick="stkM()">Restock</button>` +
          `<button type="button" class="btn sm" onclick="prdM()">+ Add Product</button>` +
        `</div>` +
      `</div>` +

      `<div class="inv-tier2">` +
        `<div class="chip-row">${cats.map((c) => `<button type="button" class="chip ${c === INV_CAT ? "on" : ""}" data-cat="${E(c)}" onclick="setInvCat(this.dataset.cat)">${c === "ALL" ? "All" : E(c)}<em>${catCounts[c]}</em></button>`).join("")}</div>` +
        `<div class="inv-tier2-selects${hasFilters ? "" : " single"}">` +
          `<select onchange="INV_ST=this.value;draw()" aria-label="Filter by stock status">` +
            `<option value="ALL" ${INV_ST === "ALL" ? "selected" : ""}>All Stock Status</option>` +
            `<option value="ok" ${INV_ST === "ok" ? "selected" : ""}>In Stock</option>` +
            `<option value="wn" ${INV_ST === "wn" ? "selected" : ""}>Low Stock</option>` +
            `<option value="er" ${INV_ST === "er" ? "selected" : ""}>Out of Stock</option>` +
            `<option value="brk" ${INV_ST === "brk" ? "selected" : ""}>Broken Size Runs</option>` +
          `</select>` +
          (hasFilters ? `<button type="button" class="btn sm s" onclick="clearInvFilters()">Clear</button>` : "") +
        `</div>` +
      `</div>` +
    `</div>` +

    (VM === "grid" ? gridHtml : tableHtml) +

    `<div class="g card"><h3>Stock Movements <small class="mu">${S.log.length ? "Latest " + Math.min(10, S.log.length) : ""}</small></h3>${
      S.log.length
        ? S.log.slice(0, 10).map(
            (l) =>
              `<div class="log-row">` +
              `<div><b>${E(l.p)}</b> <span class="pill" style="margin-left:5px">${E(l.k)}</span><div class="mu" style="font-size:12px;margin-top:2px">${E(l.n) || "Adjustment"}</div></div>` +
              `<div style="text-align:right;flex-shrink:0"><span class="pill ${l.q > 0 ? "ok" : "er"}">${l.q > 0 ? "+" : ""}${l.q}</span><div class="mu" style="font-size:11px;margin-top:3px">${l.d}</div></div>` +
              `</div>`
          ).join("")
        : `<p class="mu" style="margin:4px 0">No stock movements recorded.</p>`
    }</div>`
  );
}

initPage(renderInventory);
