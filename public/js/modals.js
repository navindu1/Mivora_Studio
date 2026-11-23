// Mivora Studio v5.1 - Production Modals + Smart 1st-Invoice -> WhatsApp Text Flow

const M = (h) => { $("#m").innerHTML = h; setTimeout(lbl); $("#m").classList.add("on"); };
const cm = () => { $("#m").classList.remove("on"); $("#m").innerHTML = ""; };
const v = (i) => ($("#" + i) ? $("#" + i).value : "");
const pop = (l, i, o, ex = "") => `<label>${l}<select id="${i}" ${ex}>${o}</select></label>`;
const opts = (a) => a.map((x) => `<option>${E(x)}</option>`).join("");
const popt = () => S.P.filter((p) => !p.arch).map((p) => `<option value="${p.id}">${E(p.name)}</option>`).join("");
const fld = (l, i, t = "text", val = "") => `<label>${l}<input id="${i}" type="${t}" value="${E(val)}"></label>`;
const pwFld = (l, i, ph = "••••••••") =>
  `<label>${l}<div class="pw-wrap"><input id="${i}" type="password" placeholder="${E(ph)}"><button type="button" class="pw-eye" onclick="tgPw(this)" aria-label="Show password">${EYE_OPEN_SVG}</button></div></label>`;
const mdl = (t, b, ok, okLabel = "Save") =>
  M(`<div class="g mb"><h2 style="margin-top:0">${t}</h2>${b}<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button type="button" class="btn s" onclick="cm()">Cancel</button><button type="button" class="btn" onclick="${ok}">${okLabel}</button></div></div>`);

/* ==================== NOTIFICATIONS ==================== */

function ntf() {
  const L = low();
  const pk = S.O.filter((o) => o.st < 2);
  const cd = S.O.filter(cod);
  M(
    `<div class="g mb"><h2 style="margin-top:0">Notifications</h2>` +
      L.map((p) => `<div class="rw"><span>${E(p.name)}<br><small class="mu">${pst(p)[0]} · ${tot(p)} units left</small></span><button type="button" class="btn sm s" onclick="cm();stkM()">Restock</button></div>`).join("") +
      (pk.length ? `<div class="rw"><span>${pk.length} orders waiting to be packed</span><a class="btn sm s" href="/orders">Open</a></div>` : "") +
      (cd.length && isAdmin() ? `<div class="rw"><span>${cd.length} COD payments with couriers<br><small class="mu">${fm(cd.reduce((s, o) => s + ot(o), 0))}</small></span><a class="btn sm s" href="/finance">Settle</a></div>` : "") +
      (!L.length && !pk.length && !cd.length ? `<p class="mu">No pending alerts.</p>` : "") +
      `<br><button type="button" class="btn s" onclick="cm()">Close</button></div>`
  );
}

/* ==================== CHANGE PASSWORD ==================== */

function pwdM() {
  mdl(
    "Change Password",
    `<div class="fr" style="grid-template-columns:1fr">` +
      pwFld("Current Password", "cp1") +
      pwFld("New Password (min 6 characters)", "cp2") +
      pwFld("Confirm New Password", "cp3") +
      `</div>`,
    "doChangePwd()",
    "Update Password"
  );
}

async function doChangePwd() {
  const cur = v("cp1");
  const nw = v("cp2");
  const cf = v("cp3");
  if (!cur || !nw) return showAlert("Please fill in all password fields.", { title: "Missing Fields", type: "wn" });
  if (nw.length < 6) return showAlert("New password must be at least 6 characters.", { title: "Password Too Short", type: "wn" });
  if (nw !== cf) return showAlert("New password and confirmation do not match.", { title: "Mismatch", type: "wn" });

  try {
    await apiCall("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword: cur, newPassword: nw }),
    });
    cm();
    toast("Password updated", "ok");
  } catch (err) {
    showAlert(err.message, { title: "Password Change Failed", type: "er" });
  }
}

/* ==================== MIVORA v4: SMART PICKERS & PRODUCT STUDIOS ==================== */

const TAG_STATE = {
  addCols: ["Black", "Ivory"],
  addSizes: ["S", "M", "L"],
  addQty: { S: 3, M: 3, L: 3 },
  addPhotos: {},
  editCols: [],
  editSizes: [],
  mxColor: "",
  mxIdx: 0,
  mxTab: "stock",
};

let MX_DRAFT = null;

const PRESET_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "Free"];
const DEFAULT_CATS = ["Tops", "Dresses", "Frocks", "Pants", "Skirts", "Co-ord Sets", "Abayas", "Sarees", "Outerwear", "Accessories"];
const DEFAULT_FABRICS = ["Cotton", "Linen", "Silk", "Crepe", "Chiffon", "Rayon", "Satin", "Denim", "Jersey", "Velvet"];

function getCategoryList() {
  const existing = [...new Set(S.P.map((p) => (p.cat || "").trim()).filter(Boolean))];
  const seen = new Set(existing.map((c) => c.toLowerCase()));
  return { existing, all: [...existing, ...DEFAULT_CATS.filter((c) => !seen.has(c.toLowerCase()))] };
}

function getFabricList() {
  const existing = [...new Set(S.P.map((p) => (p.fabric || "").trim()).filter(Boolean))];
  const seen = new Set(existing.map((f) => f.toLowerCase()));
  return [...existing, ...DEFAULT_FABRICS.filter((f) => !seen.has(f.toLowerCase()))];
}

function renderSmartCombo(label, inputId, sugId, val, placeholder, kind) {
  return (
    `<label>${label}` +
      `<div class="combo-wrap">` +
        `<input id="${inputId}" type="text" value="${E(val)}" placeholder="${E(placeholder)}" autocomplete="off" ` +
          `onfocus="showComboSug('${kind}','${inputId}','${sugId}',this.value)" ` +
          `oninput="showComboSug('${kind}','${inputId}','${sugId}',this.value)">` +
        `<svg class="combo-chev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>` +
        `<div class="tag-sug" id="${sugId}"></div>` +
      `</div>` +
    `</label>`
  );
}

function showComboSug(kind, inputId, sugId, query) {
  const sug = document.getElementById(sugId);
  if (!sug) return;
  const q = String(query || "").trim().toLowerCase();
  const list = kind === "cat" ? getCategoryList().all : getFabricList();
  const matches = list.filter((item) => !q || item.toLowerCase().includes(q)).slice(0, 14);
  let html = matches
    .map((item) => `<button type="button" class="tag-sug-item" data-v="${E(item)}" onmousedown="event.preventDefault();pickComboVal('${inputId}','${sugId}',this.dataset.v)">${E(item)}</button>`)
    .join("");
  if (q && !matches.some((m) => m.toLowerCase() === q)) {
    const cap = query.trim().replace(/\b\w/g, (ch) => ch.toUpperCase());
    html = `<button type="button" class="tag-sug-item" data-v="${E(cap)}" onmousedown="event.preventDefault();pickComboVal('${inputId}','${sugId}',this.dataset.v)">+ Add "${E(cap)}"</button>` + html;
  }
  sug.innerHTML = html;
  sug.classList.toggle("on", Boolean(html));
}

function pickComboVal(inputId, sugId, val) {
  const inp = document.getElementById(inputId);
  if (inp) inp.value = val;
  const sug = document.getElementById(sugId);
  if (sug) sug.classList.remove("on");
}

function runTagCb(cbKey) {
  if (cbKey === "add") refreshAddProdUI();
  else if (cbKey === "edit") refreshEditTagsUI();
}

function renderColorTagPicker(stateKey, boxId, cbKey) {
  const list = TAG_STATE[stateKey] || [];
  return (
    `<div class="tag-field" style="margin-bottom:0">` +
      `<div class="tag-head">` +
        `<span class="tag-head-lbl">Colorways</span>` +
        `<div class="tag-head-acts"><button type="button" class="tag-mini-btn" onclick="clearColorTags('${stateKey}','${boxId}','${cbKey}')">Clear</button></div>` +
      `</div>` +
      `<div class="tag-box" onclick="this.querySelector('input').focus()">` +
        list.map((c) =>
          `<span class="tag-pill"><i class="sw-dot" style="background:${colHex(c)}"></i>${E(fmtColor(c))}<button type="button" data-c="${E(c)}" onclick="event.stopPropagation();rmColorTag('${stateKey}',this.dataset.c,'${boxId}','${cbKey}')">×</button></span>`
        ).join("") +
        `<input class="tag-input" id="${boxId}_inp" placeholder="Type color (e.g. Wine, Sage)…" autocomplete="off" ` +
          `oninput="showColorSug('${stateKey}','${boxId}',this.value,'${cbKey}')" ` +
          `onfocus="showColorSug('${stateKey}','${boxId}',this.value,'${cbKey}')" ` +
          `onkeydown="handleColorTagKey(event,'${stateKey}','${boxId}','${cbKey}')">` +
      `</div>` +
      `<div class="tag-sug" id="${boxId}_sug"></div>` +
    `</div>`
  );
}

function showColorSug(stateKey, boxId, query, cbKey) {
  const sug = document.getElementById(boxId + "_sug");
  if (!sug) return;
  const q = String(query || "").trim().toLowerCase();
  const existing = new Set((TAG_STATE[stateKey] || []).map((x) => x.toLowerCase()));
  const matches = COLOR_LIST.filter(([name]) => !existing.has(name.toLowerCase()) && (!q || name.toLowerCase().includes(q))).slice(0, 14);
  let html = matches
    .map(([name, hex]) => `<button type="button" class="tag-sug-item" data-c="${E(name)}" onmousedown="event.preventDefault();addColorTag('${stateKey}',this.dataset.c,'${boxId}','${cbKey}')"><i style="background:${hex}"></i>${E(name)}</button>`)
    .join("");
  if (q && !existing.has(q) && !matches.some(([n]) => n.toLowerCase() === q)) {
    const cap = query.trim().replace(/\b\w/g, (ch) => ch.toUpperCase());
    html = `<button type="button" class="tag-sug-item" data-c="${E(cap)}" onmousedown="event.preventDefault();addColorTag('${stateKey}',this.dataset.c,'${boxId}','${cbKey}')"><i style="background:${colHex(cap)}"></i>+ Add "${E(cap)}"</button>` + html;
  }
  sug.innerHTML = html;
  sug.classList.toggle("on", Boolean(html));
}

function hideAllTagSugs() {
  document.querySelectorAll(".tag-sug.on").forEach((el) => el.classList.remove("on"));
}
document.addEventListener("click", (e) => {
  if (!e.target.closest(".tag-field") && !e.target.closest(".combo-wrap")) hideAllTagSugs();
});

function handleColorTagKey(e, stateKey, boxId, cbKey) {
  if (e.key === "Enter" || e.key === ",") {
    e.preventDefault();
    const val = e.target.value.replace(/,/g, "").trim();
    if (val) addColorTag(stateKey, val, boxId, cbKey);
  } else if (e.key === "Backspace" && !e.target.value && TAG_STATE[stateKey].length) {
    TAG_STATE[stateKey].pop();
    runTagCb(cbKey);
  }
}

function addColorTag(stateKey, rawName, boxId, cbKey) {
  const formatted = fmtColor(rawName);
  if (!formatted) return;
  const exists = TAG_STATE[stateKey].some((x) => x.toLowerCase() === formatted.toLowerCase());
  if (!exists) TAG_STATE[stateKey].push(formatted);
  hideAllTagSugs();
  runTagCb(cbKey);
  const inp = document.getElementById(boxId + "_inp");
  if (inp) { inp.value = ""; inp.focus(); }
}

function rmColorTag(stateKey, color, boxId, cbKey) {
  TAG_STATE[stateKey] = TAG_STATE[stateKey].filter((x) => x !== color);
  if (stateKey === "addCols" && TAG_STATE.addPhotos[color]) delete TAG_STATE.addPhotos[color];
  runTagCb(cbKey);
}

function clearColorTags(stateKey, boxId, cbKey) {
  TAG_STATE[stateKey] = [];
  if (stateKey === "addCols") TAG_STATE.addPhotos = {};
  runTagCb(cbKey);
}

function renderSizeTagPicker(stateKey, boxId, cbKey) {
  const list = TAG_STATE[stateKey] || [];
  return (
    `<div class="tag-field" style="margin-bottom:0">` +
      `<div class="tag-head">` +
        `<span class="tag-head-lbl">Available Sizes</span>` +
        `<div class="tag-head-acts">` +
          PRESET_SIZES.map((sz) => {
            const on = list.includes(sz);
            return `<button type="button" class="tag-mini-btn ${on ? "on" : ""}" data-s="${E(sz)}" onclick="tgSizeTag('${stateKey}',this.dataset.s,'${cbKey}')">${E(sz)}</button>`;
          }).join("") +
          `<button type="button" class="tag-mini-btn" onclick="clearSizeTags('${stateKey}','${cbKey}')">Clear</button>` +
        `</div>` +
      `</div>` +
      `<div class="tag-box" onclick="this.querySelector('input').focus()">` +
        list.map((s) =>
          `<span class="tag-pill">${E(s)}<button type="button" data-s="${E(s)}" onclick="event.stopPropagation();tgSizeTag('${stateKey}',this.dataset.s,'${cbKey}')">×</button></span>`
        ).join("") +
        `<input class="tag-input" id="${boxId}_inp" placeholder="Custom size (e.g. 28, 30) & Enter…" onkeydown="handleSizeTagKey(event,'${stateKey}','${cbKey}')">` +
      `</div>` +
    `</div>`
  );
}

function tgSizeTag(stateKey, sz, cbKey) {
  const list = TAG_STATE[stateKey];
  const idx = list.indexOf(sz);
  if (idx >= 0) list.splice(idx, 1);
  else {
    list.push(sz);
    if (stateKey === "addSizes" && TAG_STATE.addQty[sz] == null) TAG_STATE.addQty[sz] = 3;
  }
  runTagCb(cbKey);
}

function clearSizeTags(stateKey, cbKey) {
  TAG_STATE[stateKey] = [];
  runTagCb(cbKey);
}

function handleSizeTagKey(e, stateKey, cbKey) {
  if (e.key === "Enter" || e.key === ",") {
    e.preventDefault();
    const val = e.target.value.replace(/,/g, "").trim();
    if (val && !TAG_STATE[stateKey].includes(val)) {
      TAG_STATE[stateKey].push(val);
      if (stateKey === "addSizes" && TAG_STATE.addQty[val] == null) TAG_STATE.addQty[val] = 3;
      runTagCb(cbKey);
    }
    e.target.value = "";
  }
}

/* ==================== 2-COLUMN ADD PRODUCT STUDIO ==================== */

function prdM() {
  TAG_STATE.addCols = ["Black", "Ivory"];
  TAG_STATE.addSizes = ["S", "M", "L"];
  TAG_STATE.addQty = { S: 3, M: 3, L: 3 };
  TAG_STATE.addPhotos = {};

  const defaultCat = getCategoryList().existing[0] || "Tops";
  const adm = isAdmin();

  M(
    `<div class="g mb prd-modal">` +
      `<div class="prd-head">` +
        `<div><h2>Add Product</h2><small class="mu">Create style, variants, opening stock &amp; colorway photos</small></div>` +
        `<button type="button" class="btn sm s" onclick="cm()">Close ✕</button>` +
      `</div>` +

      `<div class="prd-body">` +
        `<div class="prd-col">` +
          `<div class="prd-sec-title"><span>Style &amp; Pricing</span></div>` +
          `<label>Product Name<input id="a1" type="text" placeholder="e.g. Linen Wrap Midi Dress" autofocus></label>` +
          `<div class="prd-row2">` +
            renderSmartCombo("Category", "a2", "addCatSug", defaultCat, "Select or type…", "cat") +
            renderSmartCombo("Fabric / Material", "aFab", "addFabSug", "", "Linen, Cotton, Silk…", "fab") +
          `</div>` +
          `<div class="${adm ? "prd-row3" : "prd-row2"}">` +
            (adm ? `<label>Cost (${E(S.cur || "LKR")})<input id="a3" class="num-clean" type="number" min="0" placeholder="0" oninput="updAddMargin()"></label>` : "") +
            `<label>Selling Price (${E(S.cur || "LKR")})<input id="a4" class="num-clean" type="number" min="0" placeholder="0" oninput="updAddMargin()"></label>` +
            `<label>Low-Stock Alert<input id="a5" class="num-clean" type="number" min="0" value="10"></label>` +
          `</div>` +
          `<div id="addProfitBar" class="profit-strip" style="display:none"></div>` +
          `<label>Style / Care Notes <small class="mu" style="display:inline;font-weight:400">(optional)</small><input id="aDesc" type="text" placeholder="e.g. Relaxed fit, hand wash cold"></label>` +
          `<div id="addSizeWrap"></div>` +
          `<div id="addQtyWrap"></div>` +
        `</div>` +

        `<div class="prd-col">` +
          `<div class="prd-sec-title"><span>Colorways &amp; Media</span><small class="mu" id="addColCount"></small></div>` +
          `<div id="addColWrap"></div>` +
          `<div id="addPhotoWrap"></div>` +
        `</div>` +
      `</div>` +

      `<div class="prd-foot">` +
        `<div class="prd-foot-meta" id="addFootSummary"></div>` +
        `<div class="prd-foot-acts">` +
          `<button type="button" class="btn s" onclick="cm()">Cancel</button>` +
          `<button type="button" class="btn" id="addProdBtn" onclick="addP()">Save Product</button>` +
        `</div>` +
      `</div>` +
    `</div>`
  );
  refreshAddProdUI();
}

function updAddMargin() {
  const bar = $("#addProfitBar");
  if (!bar || !isAdmin()) return;
  const cost = Number(v("a3")) || 0;
  const price = Number(v("a4")) || 0;
  if (price > 0) {
    const profit = price - cost;
    const pct = Math.round((profit / price) * 100);
    const cls = pct >= 30 ? "ok" : pct >= 10 ? "wn" : "er";
    bar.innerHTML =
      `<span>Unit Profit: <b class="${cls}">${fm(profit)}</b></span>` +
      `<span class="pill ${cls}">${pct}% margin</span>`;
    bar.style.display = "flex";
  } else {
    bar.style.display = "none";
  }
}

function updAddSummary() {
  const el = $("#addFootSummary");
  if (!el) return;
  const cols = TAG_STATE.addCols.length;
  const sizes = TAG_STATE.addSizes.length;
  const perColor = TAG_STATE.addSizes.reduce((s, sz) => s + (Number(TAG_STATE.addQty[sz]) || 0), 0);
  const total = perColor * cols;
  el.innerHTML = `<b>${cols * sizes}</b> variants (${cols} color${cols === 1 ? "" : "s"} × ${sizes} size${sizes === 1 ? "" : "s"}) · <b>${total}</b> opening units`;
}

function setAddQty(sz, val) {
  TAG_STATE.addQty[sz] = Math.max(0, Math.floor(Number(val) || 0));
  updAddSummary();
}

function applyAddStockAll() {
  const n = Math.max(0, Math.floor(Number(v("addFillVal")) || 0));
  TAG_STATE.addSizes.forEach((s) => { TAG_STATE.addQty[s] = n; });
  refreshAddProdUI();
}

function applyAddStockCurve() {
  const base = Math.max(1, Math.floor(Number(v("addFillVal")) || 2));
  const sz = TAG_STATE.addSizes;
  const weights = { XXS: 1, XS: 1, S: 2, M: 3, L: 3, XL: 2, XXL: 1, XXXL: 1, FREE: 4 };
  sz.forEach((s, idx) => {
    const w = weights[String(s).toUpperCase()] ?? (idx === Math.floor(sz.length / 2) ? 3 : 2);
    TAG_STATE.addQty[s] = w * base;
  });
  refreshAddProdUI();
  toast("Applied apparel size curve", "ok");
}

function refreshAddProdUI() {
  const cw = $("#addColWrap");
  const pw = $("#addPhotoWrap");
  const sw = $("#addSizeWrap");
  const qw = $("#addQtyWrap");
  if (!cw) return;

  if ($("#addColCount")) $("#addColCount").textContent = `${TAG_STATE.addCols.length} color${TAG_STATE.addCols.length === 1 ? "" : "s"}`;

  cw.innerHTML =
    `<div class="tag-field" style="margin-bottom:0">` +
      `<div class="cw-search">` +
        `<svg class="cw-search-ico" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>` +
        `<input class="tag-input" id="addCol_inp" placeholder="Add colorway (e.g. Wine, Sage, Mocha)…" autocomplete="off" ` +
          `oninput="showColorSug('addCols','addCol',this.value,'add')" ` +
          `onfocus="showColorSug('addCols','addCol',this.value,'add')" ` +
          `onkeydown="handleColorTagKey(event,'addCols','addCol','add')">` +
        (TAG_STATE.addCols.length ? `<button type="button" class="cw-clear-btn" onclick="clearColorTags('addCols','addCol','add')">Clear</button>` : "") +
      `</div>` +
      `<div class="tag-sug" id="addCol_sug"></div>` +
    `</div>`;

  const camSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="12" cy="12" r="3.2"/><path d="M8.5 5 10 3h4l1.5 2"/></svg>`;

  pw.innerHTML = TAG_STATE.addCols.length
    ? `<div class="cw-grid">` +
        TAG_STATE.addCols.map((c) => {
          const arr = TAG_STATE.addPhotos[c] || [];
          const hasPhotos = arr.length > 0;
          return (
            `<div class="cw-card">` +
              `<div class="cw-card-hd">` +
                `<span class="cw-card-name"><i class="cw-dot" style="background:${colHex(c)}"></i><b>${E(fmtColor(c))}</b></span>` +
                `<button type="button" class="cw-card-rm" title="Remove ${E(fmtColor(c))}" data-c="${E(c)}" onclick="rmColorTag('addCols',this.dataset.c,'addCol','add')">×</button>` +
              `</div>` +
              (hasPhotos
                ? `<div class="cw-thumbs">` +
                    arr.map((it, pIdx) =>
                      `<div class="cw-th"><img src="${it.preview}" alt="${E(fmtColor(c))}"><button type="button" data-c="${E(c)}" onclick="rmQueuedAddPhoto(this.dataset.c,${pIdx})">×</button></div>`
                    ).join("") +
                    `<label class="cw-add-mini" title="Add more photos">` +
                      `<input type="file" accept="image/*" multiple class="sr-file" data-c="${E(c)}" onchange="queueAddPhotos(this.dataset.c,this)">` +
                      `<span>+</span>` +
                    `</label>` +
                  `</div>`
                : `<label class="cw-drop">` +
                    `<input type="file" accept="image/*" multiple class="sr-file" data-c="${E(c)}" onchange="queueAddPhotos(this.dataset.c,this)">` +
                    `${camSvg}<span>Add photo</span>` +
                  `</label>`) +
            `</div>`
          );
        }).join("") +
      `</div>`
    : `<div class="cw-empty">Type a color above to add swatches &amp; photos.</div>`;

  sw.innerHTML = renderSizeTagPicker("addSizes", "addSz", "add");

  qw.innerHTML = TAG_STATE.addSizes.length
    ? `<div class="ss-wrap">` +
        `<div class="ss-head">` +
          `<span class="ss-head-l">Opening Stock per Size</span>` +
          `<div class="ss-bulk">` +
            `<input id="addFillVal" class="num-clean" type="number" min="0" value="3" aria-label="Bulk stock amount">` +
            `<button type="button" class="tag-mini-btn" onclick="applyAddStockAll()">Set All</button>` +
            `<button type="button" class="tag-mini-btn" onclick="applyAddStockCurve()" title="Apply proportional S/M/L fashion curve">Size Curve</button>` +
          `</div>` +
        `</div>` +
        `<div class="ss-grid">` +
          TAG_STATE.addSizes.map((s) => {
            const val = TAG_STATE.addQty[s] ?? 3;
            return (
              `<div class="ss-cell">` +
                `<span class="ss-sz">${E(s)}</span>` +
                `<input class="ss-inp num-clean" type="number" min="0" value="${val}" data-s="${E(s)}" oninput="setAddQty(this.dataset.s,this.value)" onfocus="this.select()">` +
              `</div>`
            );
          }).join("") +
        `</div>` +
      `</div>`
    : "";

  updAddSummary();
}

async function queueAddPhotos(color, input) {
  const files = [...(input.files || [])];
  if (!files.length) return;
  try {
    toast(files.length > 1 ? `Optimizing ${files.length} photos…` : "Optimizing photo…", "ok");
    if (!TAG_STATE.addPhotos[color]) TAG_STATE.addPhotos[color] = [];
    for (const rawFile of files) {
      const optimized = await compressImage(rawFile);
      TAG_STATE.addPhotos[color].push({ file: optimized, preview: URL.createObjectURL(optimized) });
    }
  } finally {
    try { input.value = ""; } catch {}
  }
  refreshAddProdUI();
}

function rmQueuedAddPhoto(color, idx) {
  if (!TAG_STATE.addPhotos[color]) return;
  const [removed] = TAG_STATE.addPhotos[color].splice(idx, 1);
  if (removed && removed.preview) URL.revokeObjectURL(removed.preview);
  refreshAddProdUI();
}

async function addP() {
  if (!v("a1").trim()) return showAlert("Please enter a product name.", { title: "Name Required", type: "wn" });
  if (!TAG_STATE.addCols.length) return showAlert("Add at least one colorway.", { title: "Colorway Required", type: "wn" });
  if (!TAG_STATE.addSizes.length) return showAlert("Add at least one size.", { title: "Size Required", type: "wn" });

  const sizesQty = {};
  TAG_STATE.addSizes.forEach((s) => {
    sizesQty[s] = Math.max(0, Math.floor(Number(TAG_STATE.addQty[s]) || 0));
  });

  const btn = $("#addProdBtn");
  if (btn) { btn.disabled = true; btn.textContent = "Saving…"; }

  try {
    const created = await apiCall("/api/products", {
      method: "POST",
      body: JSON.stringify({
        name: v("a1").trim(),
        cat: v("a2").trim() || "Tops",
        fabric: v("aFab").trim(),
        desc: v("aDesc").trim(),
        cost: isAdmin() ? Number(v("a3")) || 0 : 0,
        price: Number(v("a4")) || 0,
        thr: Number(v("a5")) || 10,
        colors: TAG_STATE.addCols,
        sizesList: TAG_STATE.addSizes,
        sizes: sizesQty,
      }),
    });

    const totalPhotos = TAG_STATE.addCols.reduce((sum, c) => sum + (TAG_STATE.addPhotos[c]?.length || 0), 0);
    let done = 0;
    for (const c of TAG_STATE.addCols) {
      const photos = TAG_STATE.addPhotos[c] || [];
      for (const item of photos) {
        done += 1;
        if (btn) btn.textContent = `Uploading ${done}/${totalPhotos}…`;
        const fd = new FormData();
        fd.append("color", c);
        fd.append("image", item.file);
        await apiCall(`/api/products/${created.id}/photos`, { method: "POST", body: fd });
        if (item.preview) URL.revokeObjectURL(item.preview);
      }
    }

    cm();
    toast("Product added", "ok");
    await refreshData();
  } catch (err) {
    if (btn) { btn.disabled = false; btn.textContent = "Save Product"; }
    showAlert(err.message, { title: "Could Not Add Product", type: "er" });
  }
}

/* ==================== TWO-PANE EDIT PRODUCT & INTERACTIVE MATRIX STUDIO ==================== */

function initMxDraft(p) {
  const map = {};
  const orig = {};
  const cols = p.cols || [];
  const sizes = pSizes(p);
  cols.forEach((c) => {
    sizes.forEach((s) => {
      const k = `${c}|${s}`;
      const q = Number(p.v[k]) || 0;
      map[k] = q;
      orig[k] = q;
    });
  });
  MX_DRAFT = { pid: p.id, map, orig };
}

function getMxDiffs() {
  if (!MX_DRAFT) return [];
  const out = [];
  Object.keys(MX_DRAFT.map).forEach((k) => {
    const next = Number(MX_DRAFT.map[k]) || 0;
    const prev = Number(MX_DRAFT.orig[k]) || 0;
    if (next !== prev) {
      const [color, size] = k.split("|");
      out.push({ color, size, qty: next, delta: next - prev });
    }
  });
  return out;
}

function mxM(id, keepColor = null, keepTab = null) {
  const p = pr(id);
  if (!p) return;

  TAG_STATE.editCols = [...(p.cols || [])];
  TAG_STATE.editSizes = [...pSizes(p)];
  TAG_STATE.mxTab = typeof keepTab === "string" ? keepTab : "stock";

  const matchedColor = keepColor
    ? TAG_STATE.editCols.find((c) => c.toLowerCase() === String(keepColor).toLowerCase())
    : null;
  if (matchedColor) {
    TAG_STATE.mxColor = matchedColor;
  } else if (!TAG_STATE.editCols.includes(TAG_STATE.mxColor)) {
    TAG_STATE.mxColor = TAG_STATE.editCols[0] || "";
  }
  TAG_STATE.mxIdx = 0;

  initMxDraft(p);
  renderMxModal(p);
}

function switchMxTab(id, tab) {
  TAG_STATE.mxTab = tab;
  renderMxModal(pr(id));
}

function renderMxModal(p) {
  const adm = isAdmin();
  const cols = p.cols || [];
  const activeSizes = pSizes(p);
  const activeColor = TAG_STATE.mxColor || cols[0] || "";
  const cImgs = pColorImgs(p, activeColor);
  const allSlides = pSlides(p);

  if (TAG_STATE.mxIdx >= cImgs.length) TAG_STATE.mxIdx = Math.max(0, cImgs.length - 1);
  const activeUrl = cImgs[TAG_STATE.mxIdx] || (!Object.keys(p.imgs || {}).length ? p.img : "");

  const galBg = activeUrl ? "" : `background:linear-gradient(145deg,${colHex(activeColor)},#1e0b11)`;
  const galMedia = activeUrl
    ? `<img src="${E(activeUrl)}" alt="${E(p.name)}">`
    : `<div class="pcard-fallback"><b>${E(p.name.split(" ")[0])}</b><small>${E(fmtColor(activeColor))} · No photo</small></div>`;

  const showArrows = allSlides.length > 1 || cImgs.length > 1;
  const units = tot(p);
  const mgPct = p.price ? Math.round(((p.price - p.cost) / p.price) * 100) : 0;
  const [stLabel, stCls] = pst(p);
  const brk = brokenSizes(p);
  const isStockTab = TAG_STATE.mxTab !== "details";

  const matrixTabHtml =
    `<div class="mx-bulk-bar">` +
      `<span style="font-size:11.5px;font-weight:700;color:var(--mu)">Quick Fill Matrix</span>` +
      `<div class="ss-bulk">` +
        `<input id="mxBulkVal" class="num-clean" type="number" min="0" value="5" aria-label="Bulk quantity">` +
        `<button type="button" class="tag-mini-btn" onclick="mxBulkFill(${p.id},'zeros')">Fill Zeros</button>` +
        `<button type="button" class="tag-mini-btn" onclick="mxBulkFill(${p.id},'all')">Set All</button>` +
        `<button type="button" class="tag-mini-btn" onclick="mxBulkFill(${p.id},'add')">+ Add All</button>` +
      `</div>` +
    `</div>` +

    `<div class="mx-tbl-wrap"><table class="mx-tbl">` +
      `<thead><tr>` +
        `<th>Color</th>` +
        activeSizes.map((s) => `<th>${E(s)}</th>`).join("") +
        `<th>Total</th><th>+Row</th>` +
      `</tr></thead>` +
      `<tbody>` +
        cols.map((c, rIdx) => {
          const rowTot = activeSizes.reduce((sum, s) => sum + (MX_DRAFT.map[`${c}|${s}`] || 0), 0);
          return (
            `<tr>` +
              `<td><span class="mx-col-lbl"><i class="sw" style="width:13px;height:13px;background:${colHex(c)}"></i>${E(fmtColor(c))}</span></td>` +
              activeSizes.map((s, sIdx) => {
                const k = `${c}|${s}`;
                const q = MX_DRAFT.map[k] || 0;
                const dirty = q !== (MX_DRAFT.orig[k] || 0);
                const cls = `${q === 0 ? "is-zero" : q <= 2 ? "is-low" : ""} ${dirty ? "is-dirty" : ""}`;
                return (
                  `<td>` +
                    `<div class="mx-cell ${cls}" id="mxCell_${rIdx}_${sIdx}">` +
                      `<button type="button" class="mx-step dec" data-c="${E(c)}" data-s="${E(s)}" onclick="mxStep(${p.id},this.dataset.c,this.dataset.s,-1,${rIdx},${sIdx})">−</button>` +
                      `<input class="mx-inp num-clean" id="mxInp_${rIdx}_${sIdx}" type="number" min="0" value="${q}" data-c="${E(c)}" data-s="${E(s)}" oninput="mxType(${p.id},this.dataset.c,this.dataset.s,this.value,${rIdx},${sIdx})" onfocus="this.select()">` +
                      `<button type="button" class="mx-step inc" data-c="${E(c)}" data-s="${E(s)}" onclick="mxStep(${p.id},this.dataset.c,this.dataset.s,1,${rIdx},${sIdx})">+</button>` +
                    `</div>` +
                  `</td>`
                );
              }).join("") +
              `<td class="mx-row-tot" id="mxRowTot_${rIdx}">${rowTot}</td>` +
              `<td class="mx-row-act"><button type="button" class="mx-qbtn" data-c="${E(c)}" onclick="mxBumpRow(${p.id},this.dataset.c)" title="Add bulk value to all sizes in ${E(fmtColor(c))}">+</button></td>` +
            `</tr>`
          );
        }).join("") +
      `</tbody>` +
      `<tfoot><tr>` +
        `<td>Size Totals</td>` +
        activeSizes.map((s, sIdx) => {
          const colTot = cols.reduce((sum, c) => sum + (MX_DRAFT.map[`${c}|${s}`] || 0), 0);
          return `<td id="mxColTot_${sIdx}" class="${colTot === 0 ? "er" : ""}">${colTot}</td>`;
        }).join("") +
        `<td id="mxGrandTot">${Object.values(MX_DRAFT.map).reduce((a, b) => a + b, 0)}</td>` +
        `<td></td>` +
      `</tr></tfoot>` +
    `</table></div>`;

  const detailsTabHtml =
    `<div class="prd-row2">` +
      fld("Product Name", "e1", "text", p.name) +
      renderSmartCombo("Category", "e2", "edCatSug", p.cat, "Select or type…", "cat") +
    `</div>` +
    `<div class="prd-row2">` +
      renderSmartCombo("Fabric / Material", "eFab", "edFabSug", p.fabric || "", "Linen, Cotton…", "fab") +
      fld("Low-Stock Alert", "e5", "number", p.thr) +
    `</div>` +
    `<div class="${adm ? "prd-row2" : ""}">` +
      (adm ? `<label>Cost Price (${E(S.cur || "LKR")})<input id="e3" class="num-clean" type="number" min="0" value="${p.cost}"></label>` : "") +
      `<label>Selling Price (${E(S.cur || "LKR")})<input id="e4" class="num-clean" type="number" min="0" value="${p.price}"></label>` +
    `</div>` +
    fld("Style / Care Notes", "eDesc", "text", p.desc || "") +
    `<div id="editColWrap"></div>` +
    `<div id="editSizeWrap"></div>`;

  M(
    `<div class="g mb mx-modal">` +
      `<div class="prd-head">` +
        `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">` +
          `<h2>${E(p.name)}</h2>` +
          `<span class="pill">${E(p.sku)}</span>` +
          `<span class="pill ${stCls}">${stLabel}</span>` +
        `</div>` +
        `<button type="button" class="btn sm s" onclick="cm()">Close ✕</button>` +
      `</div>` +

      `<div class="mx-split">` +
        `<div class="mx-left">` +
          `<div class="mx-gal" style="${galBg}">` +
            galMedia +
            (showArrows
              ? `<button type="button" class="pcard-nav prev" onclick="mxSlide(${p.id},-1)" aria-label="Previous">‹</button>` +
                `<button type="button" class="pcard-nav next" onclick="mxSlide(${p.id},1)" aria-label="Next">›</button>`
              : "") +
            `<span class="pcard-col-tag">${E(fmtColor(activeColor))}${cImgs.length > 1 ? ` · ${TAG_STATE.mxIdx + 1}/${cImgs.length}` : ""}</span>` +
          `</div>` +

          `<div class="swatches" style="justify-content:center">` +
            cols.map((c) =>
              `<i class="sw sw-btn ${c === activeColor ? "on" : ""}" style="width:18px;height:18px;background:${colHex(c)}" title="${E(fmtColor(c))}" data-c="${E(c)}" onclick="mxPickColor(${p.id},this.dataset.c)"></i>`
            ).join("") +
          `</div>` +

          `<div style="display:flex;gap:6px;flex-wrap:wrap">` +
            `<label class="btn sm btn-file" style="flex:1">` +
              `<input type="file" accept="image/*" multiple class="sr-file" onchange="uploadMxPhotos(${p.id},this)">` +
              `+ Photo (${E(fmtColor(activeColor))})` +
            `</label>` +
            (activeUrl && cImgs.includes(activeUrl)
              ? `<button type="button" class="btn sm s er" data-u="${E(activeUrl)}" onclick="delMxPhoto(${p.id},this.dataset.u)">Remove</button>`
              : "") +
          `</div>` +

          `<div class="mx-stat-grid">` +
            `<div class="mx-stat"><small>Price</small><b>${fm(p.price)}</b></div>` +
            `<div class="mx-stat"><small>Total Stock</small><b>${units} units</b></div>` +
            (adm ? `<div class="mx-stat"><small>Margin</small><b class="ok">${mgPct}%</b></div>` : "") +
            `<div class="mx-stat"><small>Retail Value</small><b>${fm(units * p.price)}</b></div>` +
          `</div>` +
          (brk.length ? `<div class="broken-pill" style="text-align:center;padding:5px 10px">Broken run · Sold out: ${E(brk.join(", "))}</div>` : "") +
        `</div>` +

        `<div class="mx-right">` +
          `<div class="mx-tabbar">` +
            `<span class="tabs">` +
              `<span class="${isStockTab ? "on" : ""}" onclick="switchMxTab(${p.id},'stock')">Stock Matrix</span>` +
              `<span class="${!isStockTab ? "on" : ""}" onclick="switchMxTab(${p.id},'details')">Details &amp; Variants</span>` +
            `</span>` +
            `<div style="display:flex;gap:6px">` +
              `<button type="button" class="btn sm s" onclick="archP(${p.id},${!p.arch})">${p.arch ? "Restore" : "Archive"}</button>` +
              (adm ? `<button type="button" class="btn sm s er" onclick="delP(${p.id})">Delete</button>` : "") +
            `</div>` +
          `</div>` +

          `<div class="mx-pane">${isStockTab ? matrixTabHtml : detailsTabHtml}</div>` +

          `<div class="mx-dirty-bar" id="mxFooterBar">` +
            (isStockTab
              ? `<span class="mu" style="font-size:12px" id="mxDirtyMsg">Click any cell to type or hover for ±1 steppers.</span>` +
                `<div style="display:flex;gap:8px">` +
                  `<button type="button" class="btn sm s" id="mxDiscardBtn" style="display:none" onclick="mxDiscard(${p.id})">Discard</button>` +
                  `<button type="button" class="btn sm" id="mxSaveBtn" disabled onclick="mxSaveBatch(${p.id})">Save Stock</button>` +
                `</div>`
              : `<span class="mu" style="font-size:12px">Saving syncs colorways, sizes, and pricing.</span>` +
                `<button type="button" class="btn sm" onclick="saveProdEdit(${p.id})">Save Product Details</button>`) +
          `</div>` +
        `</div>` +
      `</div>` +
    `</div>`
  );

  if (!isStockTab) refreshEditTagsUI();
  else refreshMxLiveTotals(p);
}

function refreshEditTagsUI() {
  const cw = $("#editColWrap");
  const sw = $("#editSizeWrap");
  if (cw) cw.innerHTML = renderColorTagPicker("editCols", "edCol", "edit");
  if (sw) sw.innerHTML = renderSizeTagPicker("editSizes", "edSz", "edit");
}

function refreshMxLiveTotals(p) {
  if (!MX_DRAFT || !p) return;
  const cols = p.cols || [];
  const sizes = pSizes(p);
  let grand = 0;

  cols.forEach((c, rIdx) => {
    let rTot = 0;
    sizes.forEach((s, sIdx) => {
      const k = `${c}|${s}`;
      const q = Number(MX_DRAFT.map[k]) || 0;
      rTot += q;
      const cell = document.getElementById(`mxCell_${rIdx}_${sIdx}`);
      if (cell) {
        const dirty = q !== (Number(MX_DRAFT.orig[k]) || 0);
        cell.className = `mx-cell ${q === 0 ? "is-zero" : q <= 2 ? "is-low" : ""} ${dirty ? "is-dirty" : ""}`;
      }
    });
    grand += rTot;
    const rt = document.getElementById(`mxRowTot_${rIdx}`);
    if (rt) rt.textContent = rTot;
  });

  sizes.forEach((s, sIdx) => {
    const cTot = cols.reduce((sum, c) => sum + (Number(MX_DRAFT.map[`${c}|${s}`]) || 0), 0);
    const ct = document.getElementById(`mxColTot_${sIdx}`);
    if (ct) {
      ct.textContent = cTot;
      ct.className = cTot === 0 ? "er" : "";
    }
  });

  const gt = $("#mxGrandTot");
  if (gt) gt.textContent = grand;

  const diffs = getMxDiffs();
  const netDelta = diffs.reduce((s, d) => s + d.delta, 0);
  const bar = $("#mxFooterBar");
  const msg = $("#mxDirtyMsg");
  const saveBtn = $("#mxSaveBtn");
  const discBtn = $("#mxDiscardBtn");

  if (bar) bar.classList.toggle("has-changes", diffs.length > 0);
  if (saveBtn) {
    saveBtn.disabled = diffs.length === 0;
    saveBtn.textContent = diffs.length ? `Save ${diffs.length} Change${diffs.length === 1 ? "" : "s"}` : "Save Stock";
  }
  if (discBtn) discBtn.style.display = diffs.length ? "" : "none";
  if (msg) {
    msg.innerHTML = diffs.length
      ? `<b style="color:var(--tx)">${diffs.length} cell${diffs.length === 1 ? "" : "s"} edited</b> (${netDelta >= 0 ? "+" : ""}${netDelta} units)`
      : `Click any cell to type or hover for ±1 steppers.`;
  }
}

function mxType(id, color, size, rawVal, rIdx, sIdx) {
  if (!MX_DRAFT) return;
  const val = Math.max(0, Math.floor(Number(rawVal) || 0));
  MX_DRAFT.map[`${color}|${size}`] = val;
  refreshMxLiveTotals(pr(id));
}

function mxStep(id, color, size, delta, rIdx, sIdx) {
  if (!MX_DRAFT) return;
  const k = `${color}|${size}`;
  const next = Math.max(0, (Number(MX_DRAFT.map[k]) || 0) + delta);
  MX_DRAFT.map[k] = next;
  const inp = document.getElementById(`mxInp_${rIdx}_${sIdx}`);
  if (inp) inp.value = next;
  refreshMxLiveTotals(pr(id));
}

function mxBulkFill(id, mode) {
  if (!MX_DRAFT) return;
  const n = Math.max(0, Math.floor(Number(v("mxBulkVal")) || 0));
  Object.keys(MX_DRAFT.map).forEach((k) => {
    const cur = Number(MX_DRAFT.map[k]) || 0;
    if (mode === "all") MX_DRAFT.map[k] = n;
    else if (mode === "zeros" && cur === 0) MX_DRAFT.map[k] = n;
    else if (mode === "add") MX_DRAFT.map[k] = cur + n;
  });
  renderMxModal(pr(id));
}

function mxBumpRow(id, color) {
  if (!MX_DRAFT) return;
  const n = Math.max(1, Math.floor(Number(v("mxBulkVal")) || 5));
  const p = pr(id);
  pSizes(p).forEach((s) => {
    const k = `${color}|${s}`;
    MX_DRAFT.map[k] = (Number(MX_DRAFT.map[k]) || 0) + n;
  });
  renderMxModal(p);
}

function mxDiscard(id) {
  const p = pr(id);
  initMxDraft(p);
  renderMxModal(p);
}

async function mxSaveBatch(id) {
  const diffs = getMxDiffs();
  if (!diffs.length) return;
  const btn = $("#mxSaveBtn");
  if (btn) { btn.disabled = true; btn.textContent = "Saving…"; }

  try {
    await apiCall(`/api/products/${id}/stock/batch`, {
      method: "POST",
      body: JSON.stringify({
        updates: diffs.map(({ color, size, qty }) => ({ color, size, qty })),
        note: "Matrix update",
      }),
    });
    toast(`Updated ${diffs.length} stock variant${diffs.length === 1 ? "" : "s"}`, "ok");
    await refreshData();
    mxM(id, TAG_STATE.mxColor, "stock");
  } catch (err) {
    if (btn) { btn.disabled = false; btn.textContent = "Save Stock"; }
    showAlert(err.message, { title: "Stock Save Failed", type: "er" });
  }
}

function mxPickColor(id, color) {
  TAG_STATE.mxColor = color;
  TAG_STATE.mxIdx = 0;
  renderMxModal(pr(id));
}

function mxSlide(id, dir) {
  const p = pr(id);
  const slides = pSlides(p);
  if (!slides.length) return;
  const curImgs = pColorImgs(p, TAG_STATE.mxColor);
  const curUrl = curImgs[TAG_STATE.mxIdx];
  let gIdx = slides.findIndex((s) => s.color === TAG_STATE.mxColor && s.url === curUrl);
  if (gIdx < 0) gIdx = dir > 0 ? -1 : 0;
  const next = slides[(gIdx + dir + slides.length) % slides.length];
  TAG_STATE.mxColor = next.color;
  TAG_STATE.mxIdx = Math.max(0, pColorImgs(p, next.color).indexOf(next.url));
  renderMxModal(p);
}

async function uploadMxPhotos(id, input) {
  const files = [...(input.files || [])];
  if (!files.length) return;
  const color = TAG_STATE.mxColor;
  try {
    toast(files.length > 1 ? `Optimizing & uploading ${files.length} photos…` : "Optimizing & uploading…", "ok");
    for (const rawFile of files) {
      const optimized = await compressImage(rawFile);
      const fd = new FormData();
      fd.append("color", color);
      fd.append("image", optimized);
      await apiCall(`/api/products/${id}/photos`, { method: "POST", body: fd });
    }
    toast("Photo added", "ok");
    await refreshData();
    mxM(id, color, TAG_STATE.mxTab);
  } catch (err) {
    showAlert(err.message, { title: "Upload Failed", type: "er" });
  } finally {
    try { input.value = ""; } catch {}
  }
}

async function delMxPhoto(id, url) {
  const ok = await showConfirm("Remove this photo?", { title: "Delete Photo?", confirmText: "Remove", danger: true });
  if (!ok) return;
  const color = TAG_STATE.mxColor;
  try {
    await apiCall(`/api/products/${id}/photos`, {
      method: "DELETE",
      body: JSON.stringify({ color, url }),
    });
    toast("Photo removed", "ok");
    await refreshData();
    mxM(id, color, TAG_STATE.mxTab);
  } catch (err) {
    showAlert(err.message, { title: "Remove Failed", type: "er" });
  }
}

async function saveProdEdit(id) {
  if (!TAG_STATE.editCols.length) return showAlert("Keep at least one colorway.", { title: "Colorway Required", type: "wn" });
  if (!TAG_STATE.editSizes.length) return showAlert("Keep at least one size.", { title: "Size Required", type: "wn" });

  const body = {
    name: v("e1").trim(),
    cat: v("e2").trim(),
    fabric: v("eFab").trim(),
    desc: v("eDesc").trim(),
    price: Number(v("e4")) || 0,
    thr: Number(v("e5")) || 0,
    colors: TAG_STATE.editCols,
    sizesList: TAG_STATE.editSizes,
  };
  if (isAdmin() && $("#e3")) body.cost = Number(v("e3")) || 0;

  try {
    await apiCall(`/api/products/${id}`, { method: "PATCH", body: JSON.stringify(body) });
    toast("Product updated", "ok");
    await refreshData();
    mxM(id, TAG_STATE.mxColor, "details");
  } catch (err) {
    showAlert(err.message, { title: "Save Failed", type: "er" });
  }
}

async function archP(id, archived) {
  try {
    await apiCall(`/api/products/${id}`, { method: "PATCH", body: JSON.stringify({ archived: Boolean(archived) }) });
    cm();
    toast(archived ? "Product archived" : "Product restored", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Update Failed", type: "er" });
  }
}

async function delP(id) {
  const ok = await showConfirm("Delete this product permanently? This action cannot be undone.", {
    title: "Delete Product",
    confirmText: "Delete",
    danger: true,
  });
  if (!ok) return;
  try {
    await apiCall(`/api/products/${id}`, { method: "DELETE" });
    cm();
    toast("Product deleted", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Cannot Delete Product", type: "er" });
  }
}

/* ==================== STOCK ADJUSTMENTS ==================== */

function stkM() {
  if (!S.P.some((p) => !p.arch)) {
    return showAlert("Add an active product first.", {
      title: "No Active Products",
      type: "wn",
      actionText: "+ Add Product",
      onAction: () => prdM(),
      okText: "Close",
    });
  }
  mdl(
    "Restock / Adjust Stock",
    `<div class="fr">${pop("Product", "r1", popt(), 'onchange="rf()"')}${pop("Colorway", "r2", "")}${pop("Size", "r3", opts(SZ))}${fld("Change (+ in / − out)", "r4", "number", 10)}</div>${fld("Note", "r5", "text", "Restock")}`,
    "doRs()"
  );
  rf();
}

function rf() {
  const p = pr(+v("r1"));
  if (!p) return;
  $("#r2").innerHTML = opts(p.cols);
  $("#r3").innerHTML = opts(pSizes(p));
  syncSelects();
}

async function doRs() {
  try {
    await apiCall(`/api/products/${v("r1")}/stock`, {
      method: "POST",
      body: JSON.stringify({ color: v("r2"), size: v("r3"), delta: +v("r4"), note: v("r5") }),
    });
    cm();
    toast("Stock adjusted", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Stock Adjustment Failed", type: "er" });
  }
}

/* ==================== ORDERS (CREATE + FULL EDIT + SMART WHATSAPP FLOW) ==================== */

let OI = [];

function checkRepeatCustomer(rawPhone) {
  const norm = typeof normPhone === "function" ? normPhone(rawPhone) : String(rawPhone || "").replace(/\D/g, "");
  const badge = $("#custMatch");
  if (!norm || norm.length < 9) {
    if (badge) badge.classList.remove("on");
    return;
  }
  const match = cl().find((c) => normPhone(c.ph) === norm || normPhone(c.wa) === norm);
  if (!match) {
    if (badge) badge.classList.remove("on");
    return;
  }

  if ($("#o1") && !$("#o1").value.trim()) $("#o1").value = match.n || "";
  if ($("#o2") && !$("#o2").value.trim()) $("#o2").value = match.ph || "";
  if ($("#o12") && !$("#o12").value.trim()) $("#o12").value = match.wa || match.ph || "";
  if ($("#o3") && !$("#o3").value.trim()) $("#o3").value = match.addr || "";

  if (badge) {
    badge.innerHTML =
      `<span>Returning Customer: <b>${E(match.n)}</b> · ${match.o.length} order(s) · LTV ${fm(match.ltv)}${match.vip ? " · VIP" : ""}</span>` +
      `<button type="button" class="btn sm s" onclick="fillCustomerFromMatch('${E(match.ph)}')">Fill All</button>`;
    badge.classList.add("on");
  }
}

function fillCustomerFromMatch(ph) {
  const match = cl().find((c) => c.ph === ph);
  if (!match) return;
  if ($("#o1")) $("#o1").value = match.n || "";
  if ($("#o2")) $("#o2").value = match.ph || "";
  if ($("#o12")) $("#o12").value = match.wa || match.ph || "";
  if ($("#o3")) $("#o3").value = match.addr || "";
  toast("Customer details filled", "ok");
}

function ordM() {
  if (!S.P.some((p) => !p.arch)) {
    return showAlert("Add a product before creating an order.", {
      title: "No Products",
      type: "wn",
      actionText: "+ Add Product",
      onAction: () => prdM(),
      okText: "Close",
    });
  }
  OI = [];
  mdl(
    "New Order",
    `<div id="custMatch" class="cust-match"></div>` +
      `<div class="fr">` +
      `<label>Phone<input id="o2" type="tel" placeholder="077 123 4567" oninput="checkRepeatCustomer(this.value)"></label>` +
      `<label>WhatsApp<input id="o12" type="tel" placeholder="077 123 4567" oninput="checkRepeatCustomer(this.value)"></label>` +
      `</div>` +
      `<div class="fr">${fld("Customer Name", "o1")}${pop("Channel", "o4", opts(CH))}</div>` +
      `${fld("Delivery Address", "o3")}` +
      `<div class="fr">${pop("Payment", "o5", opts(["COD", "Bank Transfer", "Card/BNPL"]))}${pop("Product", "o6", popt(), 'onchange="of()"')}${pop("Colorway", "o7", "")}${pop("Size", "o8", opts(SZ))}${fld("Qty", "o9", "number", 1)}${fld("Delivery fee", "o10", "number", 350)}${fld("Discount", "o11", "number", 0)}</div>` +
      `<button type="button" class="btn s sm" onclick="addI()">+ Add item</button><div id="oi" style="margin:10px 0"></div>`,
    "addO()"
  );
  of();
}

function of() {
  const p = pr(+v("o6"));
  if (!p) return;
  $("#o7").innerHTML = opts(p.cols);
  $("#o8").innerHTML = opts(pSizes(p));
  syncSelects();
}

function renderOrderItems() {
  const el = $("#oi");
  if (!el) return;
  el.innerHTML = OI.map(
    (i, idx) =>
      `<div class="rw"><span>${E(pr(i.p).name)} · ${E(i.s)}/${E(i.c)} ×${i.q}</span><span><b>${fm(i.pr * i.q)}</b> <button type="button" class="btn sm s" onclick="rmOrderItem(${idx})">✕</button></span></div>`
  ).join("");
}

function rmOrderItem(idx) {
  OI.splice(idx, 1);
  renderOrderItems();
}

function addI() {
  const p = pr(v("o6"));
  const k = v("o7") + "|" + v("o8");
  const q = +v("o9") || 1;
  const already = OI.filter((i) => i.p == p.id && i.c + "|" + i.s === k).reduce((a, i) => a + i.q, 0);
  const have = (p.v[k] || 0) - already;
  if (have < q) {
    return showAlert(`Only ${have} unit(s) available in stock for ${v("o7")} / ${v("o8")}.`, {
      title: "Insufficient Stock",
      type: "wn",
    });
  }
  OI.push({ p: p.id, c: v("o7"), s: v("o8"), q, pr: p.price });
  renderOrderItems();
}

async function addO() {
  if (!v("o1").trim()) return showAlert("Please enter the customer's name.", { title: "Customer Required", type: "wn" });
  if (!OI.length) addI();
  if (!OI.length) return;
  try {
    const res = await apiCall("/api/orders", {
      method: "POST",
      body: JSON.stringify({
        cust: v("o1"),
        phone: v("o2") || v("o12"),
        wa: v("o12") || v("o2"),
        addr: v("o3"),
        ch: v("o4"),
        pay: v("o5"),
        ship: +v("o10") || 0,
        disc: +v("o11") || 0,
        items: OI,
      }),
    });
    OI = [];
    cm();
    toast(`Order ${res.order_code} created`, "ok");
    await refreshData();
    invM(res.order_code);
  } catch (err) {
    showAlert(err.message, { title: "Could Not Create Order", type: "er" });
  }
}

function editOrdM(code) {
  const o = S.O.find((x) => x.id === code);
  if (!o) return;
  mdl(
    `Edit Order ${o.id}`,
    `<div class="fr">` +
      fld("Customer Name", "eo_cust", "text", o.cust) +
      fld("Phone", "eo_phone", "tel", o.phone) +
      fld("WhatsApp", "eo_wa", "tel", o.wa || o.phone) +
      pop("Channel", "eo_ch", CH.map((c) => `<option ${c === o.ch ? "selected" : ""}>${c}</option>`).join("")) +
      pop("Payment Method", "eo_pay", ["COD", "Bank Transfer", "Card/BNPL"].map((m) => `<option ${m === o.pay ? "selected" : ""}>${m}</option>`).join("")) +
      fld("Delivery Fee", "eo_ship", "number", o.ship || 0) +
      fld("Discount", "eo_disc", "number", o.disc || 0) +
      `</div>` +
      fld("Delivery Address", "eo_addr", "text", o.addr || ""),
    `saveOrdEdit('${o.id}')`
  );
}

async function saveOrdEdit(code) {
  if (!v("eo_cust").trim()) return showAlert("Customer name is required.", { title: "Missing Name", type: "wn" });
  try {
    await apiCall(`/api/orders/${code}`, {
      method: "PATCH",
      body: JSON.stringify({
        cust: v("eo_cust").trim(),
        phone: v("eo_phone").trim(),
        wa: v("eo_wa").trim(),
        addr: v("eo_addr").trim(),
        ch: v("eo_ch"),
        pay: v("eo_pay"),
        ship: +v("eo_ship") || 0,
        disc: +v("eo_disc") || 0,
      }),
    });
    toast(`Order ${code} updated`, "ok");
    await refreshData();
    invM(code);
  } catch (err) {
    showAlert(err.message, { title: "Update Failed", type: "er" });
  }
}

async function mv(code, newStatus) {
  const o = S.O.find((x) => x.id === code);
  if (!o || o.st === newStatus) return;
  let restock = false;
  if (newStatus === 5 && !o.rs) {
    restock = await showConfirm("Restock these returned items back into inventory?", {
      title: "Restock Returned Items?",
      confirmText: "Yes, Restock",
      cancelText: "No, Keep Out",
    });
  }
  try {
    await apiCall(`/api/orders/${code}`, {
      method: "PATCH",
      body: JSON.stringify({ status: newStatus, restock }),
    });
    toast(`Order ${code} → ${ST[newStatus]}`, "ok");
    await refreshData();

    if ([1, 2, 3, 4].includes(newStatus)) {
      const updatedOrder = S.O.find((x) => x.id === code);
      if (updatedOrder) {
        const needFirstInv = newStatus === 1 && typeof needsInitialInvoice === "function" && needsInitialInvoice(updatedOrder);
        if (needFirstInv) {
          prewarmInvoicePng(code);
          const sendInv = await showConfirm(
            `Order ${code} is Confirmed. Send the Mivora invoice first? (Every status update after this will send as a clean WhatsApp text message.)`,
            {
              title: "Step 1 · Send Invoice",
              confirmText: "Send Invoice",
              cancelText: "Skip",
            }
          );
          if (sendInv) await shareInvoiceImage(code);
        } else {
          const waUrl = buildStatusWhatsAppUrl(updatedOrder, newStatus);
          if (waUrl) {
            const sendWa = await showConfirm(
              `Order ${code} is now ${ST[newStatus]}. Send the WhatsApp text update (with Order ID & Tracking Link) to ${updatedOrder.cust}?`,
              {
                title: `Send "${ST[newStatus]}" Text Update`,
                confirmText: "Send WhatsApp Text",
                cancelText: "Skip",
              }
            );
            if (sendWa) window.open(waUrl, "_blank", "noopener");
          }
        }
      }
    }
  } catch (err) {
    showAlert(err.message, { title: "Status Update Failed", type: "er" });
    draw();
  }
}

async function cancelOrderPrompt(code) {
  const ok = await showConfirm(`Cancel order ${code} and return all items back to inventory?`, {
    title: "Cancel Order",
    confirmText: "Cancel Order",
    danger: true,
  });
  if (!ok) return;
  await mv(code, 6);
  cm();
}

async function patchOrder(code, data, reopen) {
  try {
    await apiCall(`/api/orders/${code}`, { method: "PATCH", body: JSON.stringify(data) });
    toast("Order updated", "ok");
    await refreshData();
    if (reopen) invM(code);
  } catch (err) {
    showAlert(err.message, { title: "Update Failed", type: "er" });
  }
}

async function delOrder(code) {
  const ok = await showConfirm(`Delete order ${code} permanently? Stock will not be restored.`, {
    title: "Delete Order",
    confirmText: "Delete",
    danger: true,
  });
  if (!ok) return;
  try {
    await apiCall(`/api/orders/${code}`, { method: "DELETE" });
    cm();
    toast("Order deleted", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Delete Failed", type: "er" });
  }
}

/* ==================== FULL A4 INVOICE & HALF-A4 COURIER LABEL ==================== */

let DOC_TAB = "inv";

function invH(o, forPrint = false) {
  const s = sh();
  const sub = o.items.reduce((a, i) => a + (i.pr ?? pr(i.p).price) * i.q, 0);
  const total = ot(o);
  const payBadgeColor = o.pay === "COD" ? "#8a5a14" : "#1f7a4d";
  const payBadgeBg = o.pay === "COD" ? "#fdf4e4" : "#e8f6ee";
  const logoSrc = `${window.location.origin}/images/logos/logo-invoice.png`;

  const wrapStyle = forPrint
    ? "font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#23181b;width:210mm;min-height:297mm;margin:0 auto;background:#fff;border-top:8px solid #6A040F;display:flex;flex-direction:column"
    : "font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#23181b;width:100%;margin:0 auto;background:#fff;border:1px solid #ece3d8;border-top:5px solid #6A040F;border-radius:12px;overflow:hidden;display:flex;flex-direction:column;flex:1";

  const padH = forPrint ? "13mm 15mm 11mm" : "20px 22px";
  const padSec = forPrint ? "10mm 15mm 6mm" : "14px 22px";
  const padTbl = forPrint ? "4mm 15mm 10mm" : "6px 22px 14px";
  const padTot = forPrint ? "6mm 15mm 12mm" : "8px 22px 18px";

  const brandBlock =
    `<img src="${logoSrc}" alt="${E(s.name)}" style="max-height:${forPrint ? "54px" : "44px"};max-width:190px;width:auto;height:auto;object-fit:contain;display:block;margin-bottom:6px" onerror="this.style.display='none';this.nextElementSibling.style.display='block'">` +
    `<div style="display:none">` +
      `<div style="font:400 ${forPrint ? "52px" : "40px"}/0.95 'Pinyon Script',cursive;color:#6A040F">${E(s.name)}</div>` +
      `<div style="font-size:${forPrint ? "9.5px" : "8.5px"};letter-spacing:0.34em;color:#8c5a60;font-weight:600;margin-top:5px;margin-bottom:8px">WEAR YOUR AURA</div>` +
    `</div>`;

  return (
    `<div class="${forPrint ? "a4-inv" : ""}" style="${wrapStyle}">` +
      `<div style="background:#faf6f0;padding:${padH};display:flex;justify-content:space-between;align-items:flex-start;gap:14px;border-bottom:1px solid #ece3d8">` +
        `<div>` +
          brandBlock +
          `<div style="font-size:${forPrint ? "12.5px" : "11.5px"};color:#665559;line-height:1.5">${E(s.addr)}${s.addr && s.phone ? "<br>" : ""}${E(s.phone)}</div>` +
        `</div>` +
        `<div style="text-align:right">` +
          `<div style="font-size:10.5px;letter-spacing:0.22em;text-transform:uppercase;color:#6A040F;font-weight:700">Sales Invoice</div>` +
          `<div style="font-size:${forPrint ? "24px" : "20px"};font-weight:700;color:#23181b;margin-top:3px">${o.id}</div>` +
          `<div style="font-size:12px;color:#665559;margin-top:2px">Issued: ${o.date}</div>` +
          `<div style="margin-top:8px;display:inline-block;padding:4px 11px;border-radius:99px;font-size:11px;font-weight:700;letter-spacing:0.04em;background:${payBadgeBg};color:${payBadgeColor};border:1px solid ${payBadgeColor}33">${E(o.pay)} · ${E(pay(o))}</div>` +
        `</div>` +
      `</div>` +

      `<div style="padding:${padSec};display:grid;grid-template-columns:1.25fr 1fr;gap:16px;font-size:${forPrint ? "13px" : "12.5px"}">` +
        `<div>` +
          `<div style="font-size:10px;letter-spacing:0.14em;text-transform:uppercase;color:#8c5a60;font-weight:700;margin-bottom:5px">Billed To</div>` +
          `<div style="font-size:${forPrint ? "16px" : "14.5px"};font-weight:700;color:#23181b">${E(o.cust)}</div>` +
          `<div style="color:#554448;margin-top:3px">${E(o.phone)}</div>` +
          `<div style="color:#554448;margin-top:3px;line-height:1.45">${E(o.addr || "—")}</div>` +
        `</div>` +
        `<div style="text-align:right">` +
          `<div style="font-size:10px;letter-spacing:0.14em;text-transform:uppercase;color:#8c5a60;font-weight:700;margin-bottom:5px">Order Details</div>` +
          `<div style="color:#554448"><b>Status:</b> ${ST[o.st]}</div>` +
          `<div style="color:#554448;margin-top:3px"><b>Channel:</b> ${E(o.ch)}</div>` +
          `<div style="color:#554448;margin-top:3px"><b>Courier:</b> ${E(o.courier)}${o.trk ? ` (${E(o.trk)})` : ""}</div>` +
        `</div>` +
      `</div>` +

      `<div style="padding:${padTbl};flex:1">` +
        `<table style="width:100%;border-collapse:collapse;font-size:${forPrint ? "13px" : "12.5px"}">` +
          `<thead><tr style="background:#faf6f0;border-top:1px solid #e6dacb;border-bottom:1px solid #e6dacb">` +
            `<th style="padding:10px;text-align:left;font-size:10px;letter-spacing:0.08em;color:#6A040F">ITEM</th>` +
            `<th style="padding:10px 6px;text-align:left;font-size:10px;letter-spacing:0.08em;color:#6A040F">VARIANT</th>` +
            `<th style="padding:10px 6px;text-align:center;font-size:10px;letter-spacing:0.08em;color:#6A040F">QTY</th>` +
            `<th style="padding:10px 6px;text-align:right;font-size:10px;letter-spacing:0.08em;color:#6A040F">RATE</th>` +
            `<th style="padding:10px;text-align:right;font-size:10px;letter-spacing:0.08em;color:#6A040F">AMOUNT</th>` +
          `</tr></thead>` +
          `<tbody>` +
            o.items.map((i, idx) => {
              const unit = i.pr ?? pr(i.p).price;
              return (
                `<tr style="border-bottom:1px solid #f0e8de;background:${idx % 2 ? "#fdfbf8" : "#fff"}">` +
                  `<td style="padding:11px 10px;font-weight:600;color:#23181b">${E(i.name || pr(i.p).name)}</td>` +
                  `<td style="padding:11px 6px;color:#665559">${E(i.s)} / ${E(i.c)}</td>` +
                  `<td style="padding:11px 6px;text-align:center;font-weight:600">${i.q}</td>` +
                  `<td style="padding:11px 6px;text-align:right;color:#665559">${fm(unit)}</td>` +
                  `<td style="padding:11px 10px;text-align:right;font-weight:700;color:#23181b">${fm(unit * i.q)}</td>` +
                `</tr>`
              );
            }).join("") +
          `</tbody>` +
        `</table>` +
      `</div>` +

      `<div style="padding:${padTot};display:grid;grid-template-columns:1.15fr 1fr;gap:18px;align-items:end">` +
        `<div>` +
          (o.pay === "Bank Transfer"
            ? bankHtml()
            : `<div style="padding:12px 14px;background:#faf6f0;border:1px solid #ece3d8;border-radius:10px;font-size:12px;color:#554448;line-height:1.55">` +
                `<div style="font-size:10px;font-weight:700;letter-spacing:0.08em;color:#6A040F;margin-bottom:4px">PAYMENT NOTE</div>` +
                (o.pay === "COD" ? "Cash on Delivery: Please keep the exact total ready for the courier upon delivery." : `Paid via ${E(o.pay)}. No balance due on delivery.`) +
              `</div>`) +
        `</div>` +
        `<div style="background:#faf6f0;border:1px solid #ece3d8;border-radius:10px;padding:14px 16px;font-size:13px">` +
          `<div style="display:flex;justify-content:space-between;padding:4px 0;color:#554448"><span>Subtotal</span><b>${fm(sub)}</b></div>` +
          (o.ship ? `<div style="display:flex;justify-content:space-between;padding:4px 0;color:#554448"><span>Delivery Fee</span><b>${fm(o.ship)}</b></div>` : "") +
          (o.disc ? `<div style="display:flex;justify-content:space-between;padding:4px 0;color:#1f7a4d"><span>Discount</span><b>− ${fm(o.disc)}</b></div>` : "") +
          `<div style="height:1px;background:#e2d5c6;margin:9px 0"></div>` +
          `<div style="display:flex;justify-content:space-between;align-items:center;font-size:${forPrint ? "18px" : "16px"};font-weight:800;color:#6A040F"><span>Grand Total</span><span>${fm(total)}</span></div>` +
        `</div>` +
      `</div>` +

      `<div style="background:#faf6f0;border-top:1px solid #ece3d8;padding:14px 24px;text-align:center;font-size:11.5px;color:#7a656a">${E(s.note || "Thank you for choosing Mivora. Wear your aura.")}</div>` +
    `</div>`
  );
}

function buildPrintableDoc(id, type) {
  const o = S.O.find((x) => x.id === id);
  if (!o) return "";

  if (type === "lbl") {
    return buildBulkLabelsDoc([id], false);
  }

  return (
    `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${id}</title>` +
    `<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&family=Pinyon+Script&display=swap" rel="stylesheet">` +
    `<style>` +
      `@page{size:A4 portrait;margin:0}` +
      `*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}` +
      `html,body{margin:0;padding:0;background:#1a1114;font-family:'Plus Jakarta Sans',system-ui,sans-serif}` +
      `body{padding:16px}` +
      `.no-print{width:210mm;max-width:100%;margin:0 auto 14px;display:flex;justify-content:space-between;align-items:center;padding:12px 16px;background:#2b161d;color:#f6efe4;border:1px solid rgba(255,255,255,.15);border-radius:12px;font-size:13px}` +
      `.no-print button{background:#8e0c1c;color:#fff;border:0;border-radius:9px;padding:9px 16px;font:600 13px inherit;cursor:pointer}` +
      `.a4-inv{box-shadow:0 16px 40px rgba(0,0,0,.45)}` +
      `@media print{html,body{width:210mm;height:297mm;padding:0;margin:0;background:#fff}.no-print{display:none!important}.a4-inv{width:210mm!important;min-height:297mm!important;margin:0!important;box-shadow:none!important}}` +
    `</style></head><body>` +
      `<div class="no-print"><span><b>Mivora Full A4 Invoice</b> · ${id}</span><button onclick="window.print()">Print / Save as PDF</button></div>` +
      invH(o, true) +
    `</body></html>`
  );
}

function lblH(o, forHalfA4 = false) {
  const s = sh();
  const seedStr = (o.trk || o.id) + o.id;
  const b = [...seedStr].map((c) => (c.charCodeAt(0) % 3) + 1);
  const logoSrc = `${window.location.origin}/images/logos/logo-invoice.png`;
  const boxStyle = forHalfA4
    ? "font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#000;border:2px solid #000;border-radius:8px;padding:12px 16px;width:100%;height:100%;background:#fff;display:flex;flex-direction:column;justify-content:space-between"
    : "font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#000;border:2px solid #000;border-radius:10px;padding:14px 16px;width:100%;max-width:560px;margin:0 auto;background:#fff;display:flex;flex-direction:column;gap:10px";

  const logoBlock =
    `<div style="flex-shrink:0;display:flex;align-items:center">` +
      `<img src="${logoSrc}" alt="${E(s.name)}" style="max-height:${forHalfA4 ? "38px" : "34px"};max-width:110px;width:auto;height:auto;object-fit:contain;display:block" onerror="this.style.display='none';this.nextElementSibling.style.display='block'">` +
      `<div style="display:none;font:400 28px/1 'Pinyon Script',cursive;color:#000;padding-right:4px">${E(s.name)}</div>` +
    `</div>`;

  return (
    `<div style="${boxStyle}">` +
      `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;border-bottom:2px solid #000;padding-bottom:9px">` +
        `<div style="display:flex;align-items:center;gap:11px;min-width:0;flex:1">` +
          logoBlock +
          `<div style="width:1.5px;align-self:stretch;min-height:36px;background:#000;flex-shrink:0"></div>` +
          `<div style="min-width:0">` +
            `<div style="font-size:8.5px;letter-spacing:0.12em;font-weight:800;color:#333;text-transform:uppercase">IF UNDELIVERED, RETURN TO</div>` +
            `<div style="font-size:13px;font-weight:800;line-height:1.25;margin-top:1px">${E(s.name)}${s.phone ? ` <span style="font-weight:600;font-size:11.5px">· ${E(s.phone)}</span>` : ""}</div>` +
            `<div style="font-size:11px;color:#111;line-height:1.3;margin-top:1px">${E(s.addr || "—")}</div>` +
          `</div>` +
        `</div>` +
        `<div style="text-align:right;flex-shrink:0">` +
          `<div style="display:inline-block;padding:3px 10px;background:#000;color:#fff;font-size:11px;font-weight:800;letter-spacing:0.06em;border-radius:4px">${E(o.courier).toUpperCase()}</div>` +
          `<div style="font-size:13px;font-weight:800;margin-top:4px">${o.id}</div>` +
          `<div style="font-size:10.5px;color:#333">${o.date}</div>` +
        `</div>` +
      `</div>` +

      `<div style="display:grid;grid-template-columns:1.45fr 1fr;gap:14px;align-items:stretch;padding:6px 0">` +
        `<div>` +
          `<div style="font-size:9.5px;letter-spacing:0.12em;font-weight:700;color:#444">DELIVER TO</div>` +
          `<div style="font-size:20px;font-weight:800;line-height:1.15;margin-top:2px">${E(o.cust)}</div>` +
          `<div style="font-size:14px;margin-top:4px;line-height:1.35">${E(o.addr || "—")}</div>` +
          `<div style="font-size:16.5px;font-weight:800;margin-top:6px">Tel: ${E(o.phone)}</div>` +
        `</div>` +
        `<div style="border:2px solid #000;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:center;text-align:center;background:#f7f7f7">` +
          `<div style="font-size:10px;letter-spacing:0.1em;font-weight:800">${o.pay === "COD" ? "COLLECT CASH (COD)" : "PREPAID · DO NOT COLLECT"}</div>` +
          `<div style="font-size:23px;font-weight:800;margin-top:4px">${o.pay === "COD" ? fm(ot(o)) : fm(0)}</div>` +
          `<div style="font-size:10.5px;color:#333;margin-top:3px">${E(o.pay)}</div>` +
        `</div>` +
      `</div>` +

      `<div style="border-top:2px solid #000;padding-top:8px;display:flex;justify-content:space-between;align-items:flex-end;gap:14px">` +
        `<div style="font-size:11.5px;line-height:1.45;flex:1">` +
          `<div style="font-size:9px;letter-spacing:0.1em;font-weight:700;color:#444;margin-bottom:2px">PACKAGE CONTENTS</div>` +
          o.items.map((i) => `<b>${i.q}×</b> ${E(i.name || pr(i.p).name)} (${E(i.s)}/${E(i.c)})`).join(" &nbsp;·&nbsp; ") +
        `</div>` +
        `<div style="text-align:center;flex-shrink:0">` +
          `<div style="display:flex;justify-content:center;height:32px">${b.map((w, i) => `<i style="display:block;width:${w * 2}px;background:${i % 2 ? "#fff" : "#000"}"></i>`).join("")}</div>` +
          `<div style="font-size:11px;font-weight:800;letter-spacing:0.06em;margin-top:3px">${E(o.trk || o.id)}</div>` +
        `</div>` +
      `</div>` +
    `</div>`
  );
}

function buildBulkLabelsDoc(codes, withToolbar = true) {
  const list = S.O.filter((o) => codes.includes(o.id));
  if (!list.length) return "";

  const sheets = [];
  for (let i = 0; i < list.length; i += 2) {
    const topOrder = list[i];
    const botOrder = list[i + 1] || null;
    const isLast = i + 2 >= list.length;

    sheets.push(
      `<section class="a4-sheet${isLast ? " last" : ""}">` +
        `<div class="half-slot">${lblH(topOrder, true)}</div>` +
        `<div class="cut-line"><i></i><span>✂ &nbsp; CUT HERE &nbsp; · &nbsp; HALF-A4 COURIER LABEL</span><i></i></div>` +
        `<div class="half-slot">${
          botOrder
            ? lblH(botOrder, true)
            : `<div class="empty-half">Empty half-A4 space (1 label on this sheet)</div>`
        }</div>` +
      `</section>`
    );
  }

  return (
    `<!doctype html><html><head><meta charset="utf-8"><title>Mivora Combined A4 Labels (${list.length})</title>` +
    `<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">` +
    `<style>` +
      `@page{size:A4 portrait;margin:8mm}` +
      `*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}` +
      `body{margin:0;padding:16px;background:#1a1114;font-family:'Plus Jakarta Sans',system-ui,sans-serif}` +
      `.no-print{width:194mm;max-width:100%;margin:0 auto 14px;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 16px;background:#2b161d;color:#f6efe4;border:1px solid rgba(255,255,255,.15);border-radius:12px;font-size:13px}` +
      `.no-print button{background:#8e0c1c;color:#fff;border:0;border-radius:9px;padding:9px 16px;font:600 13px inherit;cursor:pointer}` +
      `.a4-sheet{width:194mm;height:278mm;margin:0 auto 16px;padding:0;background:#fff;display:flex;flex-direction:column;justify-content:space-between;page-break-after:always;break-after:page;overflow:hidden;box-shadow:0 14px 36px rgba(0,0,0,.45);border-radius:4px}` +
      `.a4-sheet.last{page-break-after:auto;break-after:auto}` +
      `.half-slot{height:134mm;width:100%;display:flex;align-items:stretch;justify-content:center;padding:2mm}` +
      `.cut-line{height:8mm;display:flex;align-items:center;gap:10px;padding:0 4mm;color:#666;font-size:9.5px;font-weight:700;letter-spacing:0.14em}` +
      `.cut-line i{flex:1;height:0;border-top:1.5px dashed #888}` +
      `.empty-half{width:100%;height:100%;border:1.5px dashed #ccc;border-radius:8px;display:grid;place-items:center;color:#aaa;font-size:12px}` +
      `@media print{body{background:#fff;padding:0}.no-print{display:none!important}.a4-sheet{margin:0;box-shadow:none;border-radius:0}.empty-half{border:0;color:transparent}}` +
    `</style></head><body>` +
      (withToolbar
        ? `<div class="no-print"><span><b>Mivora Combined Labels</b> · ${list.length} label(s) on ${sheets.length} A4 sheet(s) (2 per A4)</span><button onclick="window.print()">Print / Save as PDF</button></div>`
        : "") +
      sheets.join("") +
    `</body></html>`
  );
}

function triggerHiddenPrint(html) {
  if (!html) return;
  let frame = $("#mvPrintFrame");
  if (frame) frame.remove();
  frame = document.createElement("iframe");
  frame.id = "mvPrintFrame";
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);
  frame.contentDocument.open();
  frame.contentDocument.write(html);
  frame.contentDocument.close();
  frame.onload = () => {
    setTimeout(() => {
      frame.contentWindow.focus();
      frame.contentWindow.print();
    }, 400);
  };
}

function printDoc(id, type) {
  triggerHiddenPrint(buildPrintableDoc(id, type));
}

function dl(id, type) {
  const html = buildPrintableDoc(id, type);
  if (!html) return;
  downloadFile(`${type === "inv" ? "invoice-a4-" : "label-half-a4-"}${id}.html`, html, "text/html");
  toast(`${type === "inv" ? "A4 Invoice" : "Half-A4 Label"} downloaded`, "ok");
}

function printBulkLabels(codes) {
  if (!codes || !codes.length) return showAlert("Select at least one order first.", { title: "No Orders Selected", type: "wn" });
  triggerHiddenPrint(buildBulkLabelsDoc(codes, false));
}

function downloadBulkLabels(codes) {
  if (!codes || !codes.length) return showAlert("Select at least one order first.", { title: "No Orders Selected", type: "wn" });
  const html = buildBulkLabelsDoc(codes, true);
  const sheetCount = Math.ceil(codes.length / 2);
  downloadFile(`mivora-labels-combined-${TD}.html`, html, "text/html");
  toast(`Downloaded ${codes.length} label(s) on ${sheetCount} A4 sheet(s)`, "ok");
}

function switchDocTab(id, tab) {
  if (DOC_TAB === tab) return;
  DOC_TAB = tab;
  const o = S.O.find((x) => x.id === id);
  const sheet = $("#ordPaperSheet");
  const tabsBar = $("#ordDocTabs");
  if (!o || !sheet || !tabsBar) return invM(id);

  const isInv = tab !== "lbl";

  // 1. Slide active tab pill without rebuilding the modal
  tabsBar.querySelectorAll("span[data-doc]").forEach((el) => {
    el.classList.toggle("on", el.dataset.doc === tab);
  });
  if (window.MVMotion) MVMotion.syncTabGliders(tabsBar.parentElement);

  // 2. Update top-right document action button
  const actBtn = $("#ordStageActBtn");
  if (actBtn) {
    actBtn.textContent = isInv ? "Save Invoice Image" : "Print / Save Label";
    actBtn.onclick = () => (isInv ? downloadInvoicePng(o.id) : printDoc(o.id, "lbl"));
  }

  // 3. Smoothly crossfade ONLY the paper sheet content
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const swapContent = () => {
    sheet.classList.toggle("is-lbl", !isInv);
    sheet.innerHTML = isInv ? invH(o, false) : lblH(o, false);
    if (!reduced) {
      void sheet.offsetWidth;
      sheet.classList.remove("is-swapping");
    }
  };

  if (reduced) {
    swapContent();
  } else {
    sheet.classList.add("is-swapping");
    clearTimeout(sheet._swapTimer);
    sheet._swapTimer = setTimeout(swapContent, 130);
  }
}

/* ==================== HIGH-RES PNG INVOICE GENERATOR & SMART WHATSAPP SHARE ==================== */

let INV_LOGO_IMG = null;
const INV_PNG_CACHE = {};

function loadInvoiceLogo() {
  if (INV_LOGO_IMG && INV_LOGO_IMG.complete && INV_LOGO_IMG.naturalWidth > 0) {
    return Promise.resolve(INV_LOGO_IMG);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => { INV_LOGO_IMG = img; resolve(img); };
    img.onerror = () => resolve(null);
    img.src = `${window.location.origin}/images/logos/logo-invoice.png`;
  });
}

function invoiceCacheSig(o) {
  const s = sh();
  return JSON.stringify([o.id, o.date, o.st, o.cust, o.phone, o.addr, o.pay, o.set, o.courier, o.trk, o.ship, o.disc, o.items, s.name, s.phone, s.addr, s.bank_name, s.bank_acc_no]);
}

function wrapCanvasLines(ctx, text, maxW, maxLines = 4) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let cur = words[0];
  for (let i = 1; i < words.length; i++) {
    const next = cur + " " + words[i];
    if (ctx.measureText(next).width <= maxW) {
      cur = next;
    } else {
      lines.push(cur);
      cur = words[i];
      if (lines.length >= maxLines - 1) break;
    }
  }
  lines.push(cur);
  return lines.slice(0, maxLines);
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function renderInvoicePngBlob(o) {
  const sig = invoiceCacheSig(o);
  if (INV_PNG_CACHE[o.id] && INV_PNG_CACHE[o.id].sig === sig) {
    return INV_PNG_CACHE[o.id];
  }

  const s = sh();
  const logoImg = await loadInvoiceLogo();
  const sub = o.items.reduce((a, i) => a + (i.pr ?? pr(i.p).price) * i.q, 0);
  const total = ot(o);

  const W = 1200;
  const padX = 72;
  const contentW = W - padX * 2;
  const rowH = 68;
  const itemRowsH = Math.max(1, o.items.length) * rowH;
  const H = Math.max(1380, 680 + itemRowsH + 340);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#6A040F";
  ctx.fillRect(0, 0, W, 16);

  const headH = 236;
  ctx.fillStyle = "#faf6f0";
  ctx.fillRect(0, 16, W, headH);
  ctx.strokeStyle = "#ece3d8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 16 + headH);
  ctx.lineTo(W, 16 + headH);
  ctx.stroke();

  let brandBottomY = 120;
  if (logoImg) {
    const maxLH = 86;
    const maxLW = 310;
    const ratio = Math.min(maxLW / logoImg.naturalWidth, maxLH / logoImg.naturalHeight);
    const dw = Math.round(logoImg.naturalWidth * ratio);
    const dh = Math.round(logoImg.naturalHeight * ratio);
    ctx.drawImage(logoImg, padX, 54, dw, dh);
    brandBottomY = 54 + dh + 18;
  } else {
    ctx.fillStyle = "#6A040F";
    ctx.font = "600 54px Georgia, serif";
    ctx.fillText(s.name || "Mivora", padX, 114);
    ctx.fillStyle = "#8c5a60";
    ctx.font = "700 15px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText("WEAR YOUR AURA", padX, 144);
    brandBottomY = 166;
  }

  ctx.fillStyle = "#665559";
  ctx.font = "500 20px 'Plus Jakarta Sans', system-ui, sans-serif";
  if (s.addr) {
    ctx.fillText(s.addr, padX, brandBottomY);
    brandBottomY += 28;
  }
  if (s.phone) {
    ctx.fillText(s.phone, padX, brandBottomY);
  }

  ctx.textAlign = "right";
  ctx.fillStyle = "#6A040F";
  ctx.font = "700 18px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("SALES INVOICE", W - padX, 78);

  ctx.fillStyle = "#23181b";
  ctx.font = "800 40px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(String(o.id), W - padX, 126);

  ctx.fillStyle = "#665559";
  ctx.font = "500 20px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(`Issued: ${o.date}`, W - padX, 160);

  const badgeText = `${o.pay} · ${pay(o)}`;
  ctx.font = "700 18px 'Plus Jakarta Sans', system-ui, sans-serif";
  const badgeW = Math.ceil(ctx.measureText(badgeText).width) + 38;
  const badgeH = 38;
  const badgeX = W - padX - badgeW;
  const badgeY = 180;
  const isCod = o.pay === "COD";
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 19);
  ctx.fillStyle = isCod ? "#fdf4e4" : "#e8f6ee";
  ctx.fill();
  ctx.strokeStyle = isCod ? "rgba(138, 90, 20, 0.35)" : "rgba(31, 122, 77, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = isCod ? "#8a5a14" : "#1f7a4d";
  ctx.textAlign = "center";
  ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + 25);

  let y = 304;
  ctx.textAlign = "left";
  ctx.fillStyle = "#8c5a60";
  ctx.font = "700 16px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("BILLED TO", padX, y);

  ctx.fillStyle = "#23181b";
  ctx.font = "700 28px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(o.cust || "Customer", padX, y + 36);

  ctx.fillStyle = "#554448";
  ctx.font = "500 21px 'Plus Jakarta Sans', system-ui, sans-serif";
  let leftY = y + 68;
  if (o.phone) {
    ctx.fillText(o.phone, padX, leftY);
    leftY += 30;
  }
  const addrLines = wrapCanvasLines(ctx, o.addr || "—", 540, 3);
  addrLines.forEach((ln) => {
    ctx.fillText(ln, padX, leftY);
    leftY += 29;
  });

  ctx.textAlign = "right";
  ctx.fillStyle = "#8c5a60";
  ctx.font = "700 16px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("ORDER DETAILS", W - padX, y);

  ctx.fillStyle = "#554448";
  ctx.font = "500 21px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(`Status: ${ST[o.st] || "New"}`, W - padX, y + 38);
  ctx.fillText(`Channel: ${o.ch || "Direct"}`, W - padX, y + 70);
  ctx.fillText(`Courier: ${o.courier || "Standard"}${o.trk ? ` (${o.trk})` : ""}`, W - padX, y + 102);

  y = Math.max(leftY + 26, 466);
  const colItem = padX + 18;
  const colVar = padX + 440;
  const colQty = padX + 675;
  const colRate = padX + 865;
  const colAmt = W - padX - 18;

  ctx.fillStyle = "#faf6f0";
  ctx.fillRect(padX, y, contentW, 54);
  ctx.strokeStyle = "#e6dacb";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(W - padX, y);
  ctx.moveTo(padX, y + 54);
  ctx.lineTo(W - padX, y + 54);
  ctx.stroke();

  ctx.fillStyle = "#6A040F";
  ctx.font = "700 16px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("ITEM", colItem, y + 33);
  ctx.fillText("VARIANT", colVar, y + 33);
  ctx.textAlign = "center";
  ctx.fillText("QTY", colQty, y + 33);
  ctx.textAlign = "right";
  ctx.fillText("RATE", colRate, y + 33);
  ctx.fillText("AMOUNT", colAmt, y + 33);

  y += 54;
  o.items.forEach((it, idx) => {
    const unit = it.pr ?? pr(it.p).price;
    const itemName = String(it.name || pr(it.p).name || "Item");
    ctx.fillStyle = idx % 2 ? "#fdfbf8" : "#ffffff";
    ctx.fillRect(padX, y, contentW, rowH);

    ctx.strokeStyle = "#f0e8de";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, y + rowH);
    ctx.lineTo(W - padX, y + rowH);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#23181b";
    ctx.font = "600 21px 'Plus Jakarta Sans', system-ui, sans-serif";
    const nameTrim = wrapCanvasLines(ctx, itemName, 390, 1)[0] || itemName;
    ctx.fillText(nameTrim, colItem, y + 41);

    ctx.fillStyle = "#665559";
    ctx.font = "500 20px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(`${it.s} / ${it.c}`, colVar, y + 41);

    ctx.textAlign = "center";
    ctx.fillStyle = "#23181b";
    ctx.font = "600 21px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(String(it.q), colQty, y + 41);

    ctx.textAlign = "right";
    ctx.fillStyle = "#665559";
    ctx.font = "500 20px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(fm(unit), colRate, y + 41);

    ctx.fillStyle = "#23181b";
    ctx.font = "700 21px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(fm(unit * it.q), colAmt, y + 41);

    y += rowH;
  });

  const cardsY = Math.max(y + 44, H - 360);
  const leftCardW = 540;
  const rightCardW = contentW - leftCardW - 34;
  const rightCardX = padX + leftCardW + 34;
  const cardH = 212;

  drawRoundedRect(ctx, padX, cardsY, leftCardW, cardH, 16);
  ctx.fillStyle = "#faf6f0";
  ctx.fill();
  ctx.strokeStyle = "#ece3d8";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#6A040F";
  ctx.font = "700 16px 'Plus Jakarta Sans', system-ui, sans-serif";
  if (o.pay === "Bank Transfer" && (s.bank_name || s.bank_acc_no || s.bank)) {
    ctx.fillText("BANK TRANSFER DETAILS", padX + 26, cardsY + 38);
    ctx.fillStyle = "#4c3b3f";
    ctx.font = "500 19px 'Plus Jakarta Sans', system-ui, sans-serif";
    const lines = [];
    if (s.bank_name) lines.push(`Bank: ${s.bank_name}`);
    if (s.bank_branch) lines.push(`Branch: ${s.bank_branch}`);
    if (s.bank_acc_name) lines.push(`Account: ${s.bank_acc_name}`);
    if (s.bank_acc_no) lines.push(`Acc No: ${s.bank_acc_no}`);
    if (!lines.length && s.bank) lines.push(s.bank);
    lines.slice(0, 5).forEach((ln, i) => ctx.fillText(ln, padX + 26, cardsY + 72 + i * 28));
  } else {
    ctx.fillText("PAYMENT NOTE", padX + 26, cardsY + 38);
    ctx.fillStyle = "#554448";
    ctx.font = "500 20px 'Plus Jakarta Sans', system-ui, sans-serif";
    const noteStr =
      o.pay === "COD"
        ? "Cash on Delivery: Please keep the exact total ready for the courier upon delivery."
        : `Paid via ${o.pay}. No balance due upon delivery.`;
    wrapCanvasLines(ctx, noteStr, leftCardW - 52, 4).forEach((ln, i) => {
      ctx.fillText(ln, padX + 26, cardsY + 76 + i * 30);
    });
  }

  drawRoundedRect(ctx, rightCardX, cardsY, rightCardW, cardH, 16);
  ctx.fillStyle = "#faf6f0";
  ctx.fill();
  ctx.strokeStyle = "#ece3d8";
  ctx.lineWidth = 2;
  ctx.stroke();

  let ty = cardsY + 42;
  const drawTotRow = (label, val, color = "#554448") => {
    ctx.textAlign = "left";
    ctx.fillStyle = color;
    ctx.font = "500 20px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(label, rightCardX + 26, ty);
    ctx.textAlign = "right";
    ctx.font = "700 20px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(val, rightCardX + rightCardW - 26, ty);
    ty += 34;
  };

  drawTotRow("Subtotal", fm(sub));
  if (o.ship) drawTotRow("Delivery Fee", fm(o.ship));
  if (o.disc) drawTotRow("Discount", `− ${fm(o.disc)}`, "#1f7a4d");

  const divY = cardsY + cardH - 72;
  ctx.strokeStyle = "#e2d5c6";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rightCardX + 26, divY);
  ctx.lineTo(rightCardX + rightCardW - 26, divY);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#6A040F";
  ctx.font = "800 26px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("Grand Total", rightCardX + 26, divY + 44);
  ctx.textAlign = "right";
  ctx.fillText(fm(total), rightCardX + rightCardW - 26, divY + 44);

  const footH = 82;
  ctx.fillStyle = "#faf6f0";
  ctx.fillRect(0, H - footH, W, footH);
  ctx.strokeStyle = "#ece3d8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, H - footH);
  ctx.lineTo(W, H - footH);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#7a656a";
  ctx.font = "500 19px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(s.note || "Thank you for choosing Mivora. Wear your aura.", W / 2, H - 33);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png", 0.96));
  const file = new File([blob], `Mivora-Invoice-${o.id}.png`, { type: "image/png" });
  const entry = { sig, blob, file };
  INV_PNG_CACHE[o.id] = entry;
  return entry;
}

function prewarmInvoicePng(code) {
  const o = S.O.find((x) => x.id === code);
  if (o) renderInvoicePngBlob(o).catch(() => {});
}

async function downloadInvoicePng(code) {
  const o = S.O.find((x) => x.id === code);
  if (!o) return;
  try {
    const { blob } = await renderInvoicePngBlob(o);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Mivora-Invoice-${o.id}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
    toast(`Invoice ${o.id} PNG saved`, "ok");
  } catch (err) {
    showAlert("Could not generate invoice image.", { title: "Invoice Export Failed", type: "er" });
  }
}

function markOrderInvSentManually(code) {
  markInvoiceSent(code);
  toast("Marked invoice as sent — switched to WhatsApp Text mode", "ok");
  if ($("#m")?.classList.contains("on")) invM(code);
  draw();
}

function sendOrderTextAndMark(code) {
  const o = S.O.find((x) => x.id === code);
  if (!o) return;
  const waUrl = buildStatusWhatsAppUrl(o, o.st);
  if (!waUrl) return toast("Add a valid WhatsApp number first", "er");
  markInvoiceSent(o.id);
  window.open(waUrl, "_blank", "noopener");
  if ($("#m")?.classList.contains("on")) invM(o.id);
  draw();
}

function copyStatusMessage(code) {
  const o = S.O.find((x) => x.id === code);
  if (!o) return;
  const txt = buildStatusWhatsAppText(o, o.st);
  if (!txt) return toast("No text template for this status", "er");
  navigator.clipboard?.writeText(txt).then(() => toast("WhatsApp message copied", "ok"));
}

async function shareInvoiceImage(code) {
  const o = S.O.find((x) => x.id === code);
  if (!o) return;
  const ph = waN(o.wa || o.phone);
  const brand = (sh().name || "Mivora").trim();
  const caption = typeof buildInvoiceCaptionText === "function" ? buildInvoiceCaptionText(o) : "";

  try {
    const cached = INV_PNG_CACHE[o.id];
    const sig = invoiceCacheSig(o);
    const { blob, file } = cached && cached.sig === sig ? cached : await renderInvoicePngBlob(o);

    // 1. Mobile Native Share Sheet (iPhone / Android): sends the actual Invoice PNG straight to WhatsApp
    if (typeof navigator !== "undefined" && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: `${brand} Invoice ${o.id}`,
        });
        markInvoiceSent(o.id);
        toast("Invoice sent — future updates will send as WhatsApp text", "ok");
        if ($("#m")?.classList.contains("on")) invM(o.id);
        draw();
        return;
      } catch (shareErr) {
        if (shareErr && shareErr.name === "AbortError") return;
      }
    }

    // 2. Desktop / Fallback: copy PNG to clipboard + download PNG + open WhatsApp with Order ID & Tracking Link caption
    let copied = false;
    try {
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        copied = true;
      }
    } catch {}

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Mivora-Invoice-${o.id}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);

    markInvoiceSent(o.id);
    if (ph) {
      const waChatUrl = caption
        ? `https://wa.me/${ph}?text=${encodeURIComponent(caption)}`
        : `https://wa.me/${ph}`;
      window.open(waChatUrl, "_blank", "noopener");
      toast(
        copied
          ? "Invoice copied — paste (Ctrl+V) in WhatsApp! Next updates will send as text."
          : "Invoice PNG saved — attach in WhatsApp! Next updates will send as text.",
        "ok"
      );
    } else {
      toast("Invoice PNG saved (add WhatsApp number to open chat)", "ok");
    }
    if ($("#m")?.classList.contains("on")) invM(o.id);
    draw();
  } catch (err) {
    showAlert(err.message || "Could not prepare invoice image.", { title: "Invoice Share Failed", type: "er" });
  }
}

async function promptFirstInvoiceSend(code) {
  const o = S.O.find((x) => x.id === code);
  if (!o) return;
  prewarmInvoicePng(code);
  const ok = await showConfirm(
    `Order ${code} has been created for ${o.cust}. Send the initial Mivora invoice now? (Subsequent status updates will send as WhatsApp text messages.)`,
    {
      title: "Send Initial Invoice",
      confirmText: "Send Invoice",
      cancelText: "Later",
    }
  );
  if (ok) await shareInvoiceImage(code);
}

function invM(id) {
  const o = S.O.find((x) => x.id === id);
  if (!o) return;
  prewarmInvoicePng(o.id);

  const needInv = typeof needsInitialInvoice === "function" ? needsInitialInvoice(o) : false;
  const statusWa = buildStatusWhatsAppUrl(o, o.st);
  const nextWaLabel = `Send "${ST[o.st]}" Update`;
  const isInv = DOC_TAB !== "lbl";

  const stepperHtml = o.st < 5
    ? `<div class="ord-stepper">` +
        ST.slice(0, 5).map((label, idx) => {
          const cls = idx < o.st ? "done" : idx === o.st ? "now" : "";
          return `<button type="button" class="ord-st-btn ${cls}" onclick="mv('${E(o.id)}',${idx}).then(()=>{if($('#m')?.classList.contains('on'))invM('${E(o.id)}')})">${idx < o.st ? "✓ " : ""}${label}</button>`;
        }).join("") +
      `</div>`
    : "";

  const notifyBlock = o.st >= 5
    ? `<div class="inv-send-card">` +
        `<div class="inv-send-meta"><span class="mu">Order ${E(ST[o.st])}</span><span class="pill er">Closed</span></div>` +
        `<button type="button" class="btn s sm" onclick="downloadInvoicePng('${E(o.id)}')">Save Invoice Image</button>` +
      `</div>`
    : needInv
    ? `<div class="inv-send-card">` +
        `<div class="inv-send-meta">` +
          `<span>1st Message · Invoice</span>` +
          `<button type="button" class="inv-mark-btn" onclick="markOrderInvSentManually('${E(o.id)}')">Mark Sent</button>` +
        `</div>` +
        `<button type="button" class="btn" onclick="shareInvoiceImage('${E(o.id)}')">Send Invoice Image</button>` +
        `<div class="inv-send-hint">Sends the invoice image first. Every update after this goes as a WhatsApp text.</div>` +
        `<div class="ord-util-links">` +
          (statusWa ? `<button type="button" onclick="sendOrderTextAndMark('${E(o.id)}')">Send Text Instead</button>` : "") +
          `<button type="button" onclick="copyTrackLink('${E(o.id)}')">Copy Track Link</button>` +
        `</div>` +
      `</div>`
    : `<div class="inv-send-card">` +
        `<div class="inv-send-meta">` +
          `<span class="inv-sent-lbl">✓ Invoice Sent</span>` +
          `<button type="button" class="inv-mark-btn" onclick="shareInvoiceImage('${E(o.id)}')">Resend Invoice</button>` +
        `</div>` +
        (statusWa
          ? `<a class="btn" target="_blank" rel="noopener" href="${statusWa}">${nextWaLabel}</a>`
          : `<button type="button" class="btn" disabled>Add WhatsApp Number</button>`) +
        `<div class="ord-util-links">` +
          `<button type="button" onclick="copyStatusMessage('${E(o.id)}')">Copy Text</button>` +
          `<button type="button" onclick="copyTrackLink('${E(o.id)}')">Copy Track Link</button>` +
        `</div>` +
      `</div>`;

  M(
    `<div class="g mb ord-modal">` +
      `<div class="ord-top">` +
        `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">` +
          `<h2 style="margin:0;font:600 24px/1 'Cormorant Garamond',serif">Order ${o.id}</h2>` +
          `<span class="pill">${ST[o.st]}</span>` +
          `<span class="pill ${o.pay === "COD" ? "wn" : "ok"}">${o.pay} · ${pay(o)}</span>` +
          `<small class="mu">${o.date}</small>` +
        `</div>` +
        `<button type="button" class="btn sm s" onclick="cm();draw()">Close ✕</button>` +
      `</div>` +
    stepperHtml +
    `<div class="ord-split">` +
        `<div class="ord-side">` +
          `<label>Order Status<select onchange="mv('${E(o.id)}',+this.value).then(()=>{if($('#m')?.classList.contains('on'))invM('${E(o.id)}')})">${ST.map((s, i) => `<option value="${i}" ${i === o.st ? "selected" : ""}>${s}</option>`).join("")}</select></label>` +
          `<label>Courier Service<select onchange="patchOrder('${o.id}',{courier:this.value},true)">${["Pronto", "Domex", "Koombiyo", "PromptX", "Other"].map((c) => `<option ${c === o.courier ? "selected" : ""}>${c}</option>`).join("")}</select></label>` +
          `<label>Tracking Number<input value="${E(o.trk)}" placeholder="Tracking Number" onchange="patchOrder('${o.id}',{trk:this.value},true)"></label>` +
          `<label>WhatsApp Number<input value="${E(o.wa || o.phone)}" placeholder="Phone Number" onchange="patchOrder('${o.id}',{wa:this.value},true)"></label>` +

          notifyBlock +

          `<div class="ord-act-grid">` +
            `<button type="button" class="btn s sm" onclick="downloadInvoicePng('${E(o.id)}')">Save Invoice</button>` +
            `<button type="button" class="btn s sm" onclick="printDoc('${o.id}','lbl')">Print Label</button>` +
          `</div>` +

          `<div class="ord-act-grid">` +
            `<button type="button" class="btn s sm" onclick="editOrdM('${o.id}')">Edit Details</button>` +
            (o.st < 5 ? `<button type="button" class="btn s sm" onclick="exchM('${o.id}')">Size Exchange</button>` : `<button type="button" class="btn s sm" onclick="copyTrackLink('${o.id}')">Track Link</button>`) +
          `</div>` +

          `<div class="ord-danger-row">` +
            (o.st < 5 ? `<button type="button" onclick="cancelOrderPrompt('${o.id}')">Cancel Order</button>` : `<span></span>`) +
            (isAdmin() ? `<button type="button" class="er" onclick="delOrder('${o.id}')">Delete Order</button>` : `<span></span>`) +
          `</div>` +
        `</div>` +

        `<div class="ord-stage">` +
          `<div class="ord-stage-bar">` +
            `<span class="tabs" id="ordDocTabs">` +
              `<span class="${isInv ? "on" : ""}" data-doc="inv" onclick="switchDocTab('${E(o.id)}','inv')">Invoice Preview</span>` +
              `<span class="${!isInv ? "on" : ""}" data-doc="lbl" onclick="switchDocTab('${E(o.id)}','lbl')">Courier Label</span>` +
            `</span>` +
            (isInv
              ? `<button type="button" class="btn sm" id="ordStageActBtn" onclick="downloadInvoicePng('${E(o.id)}')">Save Invoice Image</button>`
              : `<button type="button" class="btn sm" id="ordStageActBtn" onclick="printDoc('${E(o.id)}','lbl')">Print / Save Label</button>`) +
          `</div>` +
          `<div class="paper-sheet ${isInv ? "" : "is-lbl"}" id="ordPaperSheet">${isInv ? invH(o, false) : lblH(o, false)}</div>` +
        `</div>` +
      `</div>` +
    `</div>`
  );
  requestAnimationFrame(() => {
    if (window.MVMotion) MVMotion.syncTabGliders($("#m"));
  });
}

/* ==================== FINANCE, CUSTOMERS, SUPPLIERS, PLANNER, USERS ==================== */

async function settle(code) {
  try {
    await apiCall("/api/orders/settle-cod", { method: "POST", body: JSON.stringify({ code: code || null }) });
    toast(code ? `COD settled for ${code}` : "All COD settled", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Settlement Failed", type: "er" });
  }
}

function expM() {
  mdl("Log Expense", `<div class="fr">${pop("Category", "e1", opts(EC))}${fld("Amount", "e2", "number")}${fld("Date", "e3", "date", TD)}${fld("Note", "e4")}</div>`, "addX()");
}

async function addX() {
  try {
    await apiCall("/api/expenses", { method: "POST", body: JSON.stringify({ d: v("e3"), cat: v("e1"), desc: v("e4"), amt: +v("e2") || 0 }) });
    cm();
    toast("Expense logged", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Failed to Log Expense", type: "er" });
  }
}

function drw(ph) {
  const c = cl().find((x) => x.ph === ph);
  if (!c) return;
  $("#dr").innerHTML =
    `<button type="button" class="btn s sm" onclick="MVMotion.toggleDrawer($('#dr'), false)">Close ✕</button>` +
    `<h2>${E(c.n)}</h2><div class="mu">${c.ph} · ${E(c.city)}</div>` +
    `<p>${c.vip ? '<span class="pill ok">VIP / Repeat</span> ' : ""}${c.risk ? '<span class="pill er">High Return Risk</span>' : ""}</p>` +
    `<h3>Order history</h3>` +
    c.o.map((o) => `<div style="padding:6px 0;border-bottom:1px solid var(--gb);cursor:pointer" onclick="invM('${o.id}')">${o.id} · ${o.date} · <b>${fm(ot(o))}</b> <span class="pill">${ST[o.st]}</span></div>`).join("") +
    `<h3>Notes</h3><textarea rows="4" onchange="saveNote('${c.ph}',this.value)">${E(S.notes[c.ph] || "")}</textarea>`;
  if (window.MVMotion) MVMotion.toggleDrawer($("#dr"), true);
  else $("#dr").classList.add("on");
}

async function saveNote(phone, note) {
  try {
    await apiCall(`/api/notes/${encodeURIComponent(phone)}`, { method: "PUT", body: JSON.stringify({ note }) });
    S.notes[phone] = note;
    toast("Note saved", "ok");
  } catch (err) {
    showAlert(err.message, { title: "Save Failed", type: "er" });
  }
}

function supM() {
  mdl("Add Supplier", `<div class="fr">${fld("Name", "u1")}${fld("Type", "u2", "text", "Wholesaler")}${fld("Phone", "u3")}${fld("City", "u4")}</div>`, "addS()");
}

async function addS() {
  if (!v("u1").trim()) return showAlert("Please enter a supplier name.", { title: "Supplier Name Required", type: "wn" });
  try {
    await apiCall("/api/suppliers", { method: "POST", body: JSON.stringify({ name: v("u1"), type: v("u2"), phone: v("u3"), city: v("u4") }) });
    cm();
    toast("Supplier added", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Could Not Add Supplier", type: "er" });
  }
}

async function delSup(id) {
  const ok = await showConfirm("Delete this supplier?", {
    title: "Delete Supplier",
    confirmText: "Delete",
    danger: true,
  });
  if (!ok) return;
  try {
    await apiCall(`/api/suppliers/${id}`, { method: "DELETE" });
    toast("Supplier deleted", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Cannot Delete Supplier", type: "er" });
  }
}

function bM() {
  if (!S.sup.length) {
    return showAlert("Add a supplier first.", {
      title: "No Suppliers",
      type: "wn",
      actionText: "+ Add Supplier",
      onAction: () => supM(),
      okText: "Close",
    });
  }
  if (!S.P.some((p) => !p.arch)) {
    return showAlert("Add a product first.", {
      title: "No Products",
      type: "wn",
      actionText: "+ Add Product",
      onAction: () => prdM(),
      okText: "Close",
    });
  }
  mdl(
    "New Purchase Batch",
    `<div class="fr">${pop("Supplier", "b1", S.sup.map((s) => `<option value="${s.id}">${E(s.name)}</option>`).join(""))}${pop("Product", "b2", popt(), 'onchange="bf()"')}${pop("Colorway", "b3", "")}${fld("Total Cost", "b4", "number")}${fld("Advance Paid", "b5", "number", 0)}${fld("ETA", "b6", "date", dd(5))}</div>` +
      `<div id="batSizesWrap"></div>`,
    "addB()"
  );
  bf();
}
const batM = bM;

function bf() {
  const p = pr(+v("b2"));
  if (!p) return;
  $("#b3").innerHTML = opts(p.cols);
  const sw = $("#batSizesWrap");
  if (sw) {
    sw.innerHTML =
      `<div class="tag-head-lbl" style="margin-bottom:6px">Quantity by Size</div>` +
      `<div class="prd-qty-grid">` +
      pSizes(p).map((s) => `<label>${E(s)}<input type="number" min="0" id="bs_${encodeURIComponent(s)}" value="0"></label>`).join("") +
      `</div>`;
  }
  syncSelects();
}

async function addB() {
  const supplier_id = +v("b1");
  const product_id = +v("b2");
  const color = v("b3").trim();
  const cost = +v("b4") || 0;
  const adv = +v("b5") || 0;
  const eta = v("b6") || dd(5);
  const p = pr(product_id);
  if (!supplier_id || !product_id || !p) {
    return showAlert("Please choose a valid supplier and product.", { title: "Missing Details", type: "wn" });
  }
  const sizes = {};
  let totalQty = 0;
  pSizes(p).forEach((s) => {
    const el = document.getElementById(`bs_${encodeURIComponent(s)}`);
    const q = Math.max(0, Math.floor(Number(el ? el.value : 0) || 0));
    if (q > 0) {
      sizes[s] = q;
      totalQty += q;
    }
  });
  if (!totalQty) {
    return showAlert("Enter a quantity of at least 1 for one or more sizes.", { title: "No Quantities Entered", type: "wn" });
  }
  try {
    await apiCall("/api/batches", {
      method: "POST",
      body: JSON.stringify({ supplier_id, product_id, color: color || (p.cols && p.cols[0]) || "Black", sizes, cost, adv, eta }),
    });
    cm();
    toast("Purchase batch created", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Batch Creation Failed", type: "er" });
  }
}

async function bst(dbId, val) {
  const b = S.B.find((x) => x.dbId === dbId);
  let updateCost = false;
  if (val === "Received" && b && !b.rcv && b.cost > 0) {
    updateCost = await showConfirm("Also update the product's unit cost price from this batch?", {
      title: "Update Product Cost?",
      confirmText: "Yes, Update Cost",
      cancelText: "Keep Current Cost",
    });
  }
  try {
    await apiCall(`/api/batches/${dbId}`, { method: "PATCH", body: JSON.stringify({ status: val, updateCost }) });
    toast(`Batch marked as ${val}`, "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Batch Update Failed", type: "er" });
    draw();
  }
}

function evM() {
  mdl("Schedule Event", `<div class="fr">${fld("Title", "p1")}${pop("Type", "p2", opts(Object.keys(EVC)))}${fld("Date", "p3", "date", TD)}</div>`, "addE()");
}

async function addE() {
  if (!v("p1").trim()) return showAlert("Please enter an event title.", { title: "Title Required", type: "wn" });
  try {
    await apiCall("/api/events", { method: "POST", body: JSON.stringify({ t: v("p1"), ty: v("p2"), d: v("p3") }) });
    cm();
    toast("Event scheduled", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Schedule Failed", type: "er" });
  }
}

async function evMv(id, d) {
  try {
    await apiCall(`/api/events/${id}`, { method: "PATCH", body: JSON.stringify({ d }) });
    toast("Event rescheduled", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Reschedule Failed", type: "er" });
  }
}

async function evDel(id) {
  const ok = await showConfirm("Delete this scheduled event?", { title: "Delete Event", confirmText: "Delete", danger: true });
  if (!ok) return;
  try {
    await apiCall(`/api/events/${id}`, { method: "DELETE" });
    toast("Event deleted", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Delete Failed", type: "er" });
  }
}

function evEditM(id) {
  const e = S.ev.find((x) => x.id == id);
  if (!e) return;
  M(
    `<div class="g mb">` +
      `<h2 style="margin-top:0">Edit Event</h2>` +
      `<div class="fr">` +
        fld("Title", "ep_t", "text", e.t) +
        pop("Type", "ep_ty", Object.keys(EVC).map((k) => `<option ${k === e.ty ? "selected" : ""}>${E(k)}</option>`).join("")) +
        fld("Date", "ep_d", "date", e.d) +
      `</div>` +
      `<div style="display:flex;justify-content:space-between;gap:8px;margin-top:14px">` +
        `<button type="button" class="btn s er" onclick="cm();evDel(${e.id})">Delete</button>` +
        `<div style="display:flex;gap:8px"><button type="button" class="btn s" onclick="cm()">Cancel</button><button type="button" class="btn" onclick="saveEvEdit(${e.id})">Save</button></div>` +
      `</div>` +
    `</div>`
  );
}

async function saveEvEdit(id) {
  if (!v("ep_t").trim()) return showAlert("Please enter an event title.", { title: "Title Required", type: "wn" });
  try {
    await apiCall(`/api/events/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ t: v("ep_t").trim(), ty: v("ep_ty"), d: v("ep_d") }),
    });
    cm();
    toast("Event updated", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Update Failed", type: "er" });
  }
}

function userM() {
  mdl(
    "Add Team Member",
    `<div class="fr">` +
      fld("Full Name", "nu1") +
      fld("Email", "nu2", "email") +
      pwFld("Password (min 6 chars)", "nu3") +
      pop("Role", "nu4", `<option value="staff">Staff</option><option value="admin">Admin</option>`) +
      `</div>`,
    "addUser()"
  );
}

async function addUser() {
  try {
    await apiCall("/api/users", { method: "POST", body: JSON.stringify({ name: v("nu1"), email: v("nu2"), password: v("nu3"), role: v("nu4") }) });
    cm();
    toast("Team member added", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Could Not Add User", type: "er" });
  }
}

async function delUser(id) {
  const ok = await showConfirm("Remove this team member's access permanently?", {
    title: "Remove User",
    confirmText: "Remove",
    danger: true,
  });
  if (!ok) return;
  try {
    await apiCall(`/api/users/${id}`, { method: "DELETE" });
    toast("User removed", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Remove Failed", type: "er" });
  }
}

function editUserM(id) {
  const u = S.users.find((x) => x.id === id);
  if (!u) return;
  mdl(
    `Edit Team Member`,
    `<div class="fr">` +
      fld("Full Name", "eu_name", "text", u.name) +
      pop("Role", "eu_role", `<option value="staff" ${u.role === "staff" ? "selected" : ""}>Staff</option><option value="admin" ${u.role === "admin" ? "selected" : ""}>Admin</option>`) +
      `</div>` +
      pwFld("Reset Password (leave blank to keep current)", "eu_pass", "Optional new password (min 6 chars)"),
    `saveUserEdit(${u.id})`,
    "Save Changes"
  );
}

async function saveUserEdit(id) {
  const payload = { name: v("eu_name").trim(), role: v("eu_role") };
  const pass = v("eu_pass");
  if (pass) {
    if (pass.length < 6) return showAlert("New password must be at least 6 characters.", { title: "Password Too Short", type: "wn" });
    payload.password = pass;
  }
  try {
    await apiCall(`/api/users/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
    cm();
    toast("Team member updated", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Update Failed", type: "er" });
  }
}

function csv(t) {
  const names = { o: "orders", s: "stock", f: "finance" };
  const r =
    t === "o"
      ? [["Order", "Customer", "Channel", "Total", "Payment", "Status"], ...S.O.map((o) => [o.id, o.cust, o.ch, ot(o), o.pay, ST[o.st]])]
      : t === "s"
      ? [["Product", "SKU", "Color", "Size", "Qty"], ...S.P.flatMap((p) => Object.entries(p.v).map(([k, q]) => [p.name, p.sku, ...k.split("|"), q]))]
      : [["Date", "Category", "Note", "Amount"], ...S.X.map((x) => [x.d, x.cat, x.desc, x.amt])];
  const s = r.map((a) => a.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\n");
  downloadFile(`mivora-${names[t]}-${TD}.csv`, s, "text/csv");
  toast("CSV downloaded", "ok");
}

async function fresh() {
  const ok = await showConfirm("Permanently clear all products, orders, expenses, suppliers, and logs? User accounts and studio settings will be preserved.", {
    title: "Reset Studio Data?",
    confirmText: "Reset All",
    danger: true,
  });
  if (!ok) return;
  try {
    await apiCall("/api/admin/clear", { method: "POST" });
    sessionStorage.removeItem("mv_cache");
    window.location.href = "/inventory";
  } catch (err) {
    showAlert(err.message, { title: "Reset Failed", type: "er" });
  }
}

/* ==================== SIZE / COLOR EXCHANGE ==================== */

function exchM(code) {
  const o = S.O.find((x) => x.id === code);
  if (!o || !o.items.length) return;
  const itemOpts = o.items
    .map((i, idx) => `<option value="${idx}">${E(i.name || pr(i.p).name)} — ${E(i.c)} / ${E(i.s)} (×${i.q})</option>`)
    .join("");

  mdl(
    `Size / Color Exchange · ${o.id}`,
    `<div class="fr" style="grid-template-columns:1fr">${pop("Order Item", "ex_item", itemOpts, `onchange="exchRefresh('${o.id}')"`)}</div>` +
      `<div class="fr">${pop("New Colorway", "ex_col", "", `onchange="exchShowStock('${o.id}')"`)} ${pop("New Size", "ex_sz", opts(SZ), `onchange="exchShowStock('${o.id}')"`)}</div>` +
      `<div id="ex_stk" class="mu" style="font-size:12px;margin-top:4px"></div>`,
    `doExchange('${o.id}')`,
    "Confirm Exchange"
  );
  exchRefresh(o.id);
}

function exchRefresh(code) {
  const o = S.O.find((x) => x.id === code);
  if (!o) return;
  const item = o.items[+v("ex_item")];
  const prod = pr(item.p);
  const cols = prod.cols && prod.cols.length ? prod.cols : [item.c];
  const sizes = pSizes(prod);
  $("#ex_col").innerHTML = opts(cols);
  $("#ex_sz").innerHTML = opts(sizes.includes(item.s) ? sizes : [item.s, ...sizes]);
  $("#ex_col").value = item.c;
  $("#ex_sz").value = item.s;
  syncSelects();
  exchShowStock(code);
}

function exchShowStock(code) {
  const o = S.O.find((x) => x.id === code);
  if (!o) return;
  const item = o.items[+v("ex_item")];
  const prod = pr(item.p);
  const c = v("ex_col");
  const s = v("ex_sz");
  const have = (prod.v && prod.v[`${c}|${s}`]) || 0;
  const ok = have >= item.q;
  const el = $("#ex_stk");
  if (el) {
    el.innerHTML =
      c === item.c && s === item.s
        ? `<span class="wn">Select a different color or size.</span>`
        : ok
        ? `<span class="ok">In stock: <b>${have}</b> unit(s) (needs ${item.q}).</span>`
        : `<span class="er">Insufficient stock: <b>${have}</b> unit(s) available (needs ${item.q}).</span>`;
  }
}

async function doExchange(code) {
  const o = S.O.find((x) => x.id === code);
  if (!o) return;
  const item = o.items[+v("ex_item")];
  if (!item || !item.id) return showAlert("Please reload the page and try again.", { title: "Exchange Error", type: "er" });

  try {
    await apiCall(`/api/orders/${code}/exchange`, {
      method: "POST",
      body: JSON.stringify({ itemId: item.id, newColor: v("ex_col"), newSize: v("ex_sz") }),
    });
    toast(`Exchanged ${code} to ${v("ex_col")} / ${v("ex_sz")}`, "ok");
    await refreshData();
    invM(code);
  } catch (err) {
    showAlert(err.message, { title: "Exchange Failed", type: "er" });
  }
}

function copyTrackLink(code) {
  const url = `${window.location.origin}/track?code=${encodeURIComponent(code)}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => toast("Tracking link copied", "ok"));
  } else {
    showAlert(url, { title: "Public Tracking Link", type: "ok" });
  }
}

function exportCourierCsv(codes) {
  const list = S.O.filter((o) => codes.includes(o.id));
  if (!list.length) return showAlert("Select at least one order first.", { title: "No Orders Selected", type: "wn" });

  const rows = [
    ["Order ID", "Recipient Name", "Phone", "Address", "City", "Item Description", "COD Amount", "Payment Type", "Courier", "Tracking No"],
    ...list.map((o) => [
      o.id,
      o.cust,
      o.phone,
      o.addr || "",
      (o.addr || "").split(",")[0] || "",
      o.items.map((i) => `${i.q}x ${i.name || pr(i.p).name} (${i.s}/${i.c})`).join("; "),
      o.pay === "COD" ? Math.round(ot(o)) : 0,
      o.pay,
      o.courier,
      o.trk || "",
    ]),
  ];
  const csvStr = rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\n");
  downloadFile(`mivora-courier-dispatch-${TD}.csv`, csvStr, "text/csv");
  toast(`Courier CSV exported (${list.length} orders)`, "ok");
}
