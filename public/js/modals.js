// Mivora Studio v2.5 - Complete Production Modals

const M = (h) => { $("#m").innerHTML = h; setTimeout(lbl); $("#m").classList.add("on"); };
const cm = () => $("#m").classList.remove("on");
const v = (i) => $("#" + i).value;
const pop = (l, i, o, ex = "") => `<label>${l}<select id="${i}" ${ex}>${o}</select></label>`;
const opts = (a) => a.map((x) => `<option>${E(x)}</option>`).join("");
const popt = () => S.P.filter((p) => !p.arch).map((p) => `<option value="${p.id}">${E(p.name)}</option>`).join("");
const fld = (l, i, t = "text", val = "") => `<label>${l}<input id="${i}" type="${t}" value="${E(val)}"></label>`;
const pwFld = (l, i, ph = "••••••••") =>
  `<label>${l}<div class="pw-wrap"><input id="${i}" type="password" placeholder="${E(ph)}"><button type="button" class="pw-eye" onclick="tgPw(this)" aria-label="Show password">${EYE_OPEN_SVG}</button></div></label>`;
const mdl = (t, b, ok, okLabel = "Save") =>
  M(`<div class="g mb"><h2 style="margin-top:0">${t}</h2>${b}<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn s" onclick="cm()">Cancel</button><button class="btn" onclick="${ok}">${okLabel}</button></div></div>`);

/* ==================== NOTIFICATIONS ==================== */

function ntf() {
  const L = low();
  const pk = S.O.filter((o) => o.st < 2);
  const cd = S.O.filter(cod);
  M(
    `<div class="g mb"><h2 style="margin-top:0">Notifications</h2>` +
      L.map((p) => `<div class="rw"><span>${E(p.name)}<br><small class="mu">${pst(p)[0]} · ${tot(p)} units left</small></span><button class="btn sm s" onclick="cm();stkM()">Restock</button></div>`).join("") +
      (pk.length ? `<div class="rw"><span>${pk.length} orders waiting to be packed</span><a class="btn sm s" href="/orders">Open</a></div>` : "") +
      (cd.length && isAdmin() ? `<div class="rw"><span>${cd.length} COD payments with couriers<br><small class="mu">${fm(cd.reduce((s, o) => s + ot(o), 0))}</small></span><a class="btn sm s" href="/finance">Settle</a></div>` : "") +
      (!L.length && !pk.length && !cd.length ? `<p class="mu">Everything looks great! No pending alerts.</p>` : "") +
      `<br><button class="btn s" onclick="cm()">Close</button></div>`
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
    toast("Password updated successfully!", "ok");
  } catch (err) {
    showAlert(err.message, { title: "Password Change Failed", type: "er" });
  }
}

/* ==================== PRODUCTS (FULL EDIT + PHOTO + MATRIX) ==================== */

function prdM() {
  mdl(
    "Add Product",
    `<div class="fr">${fld("Name", "a1")}${fld("Category", "a2", "text", "Tops")}${fld("Cost (COGS)", "a3", "number")}${fld("Selling price", "a4", "number")}${fld("Low-stock threshold", "a5", "number", 10)}${fld("Colorways (comma separated)", "a6", "text", "Black, Ivory")}</div>` +
      `<label class="mu" style="display:grid;gap:4px;margin-bottom:10px;font-size:11px;font-weight:600">Product Photo (JPG / PNG / WebP, max 5MB)<input type="file" id="aImg" accept="image/*"></label>` +
      `<small class="mu">Starting qty per size (applied to each colorway)</small>` +
      `<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:6px 0 12px">${SZ.map((s) => `<label class="mu">${s}<input type="number" min="0" id="z${s}" value="3"></label>`).join("")}</div>`,
    "addP()"
  );
}

async function addP() {
  const name = v("a1").trim();
  if (!name) return showAlert("Please enter a product name before saving.", { title: "Missing Product Name", type: "wn" });
  const sizes = {};
  SZ.forEach((s) => (sizes[s] = +v("z" + s) || 0));

  const fd = new FormData();
  fd.append("name", name);
  fd.append("cat", v("a2") || "General");
  fd.append("cost", v("a3") || 0);
  fd.append("price", v("a4") || 0);
  fd.append("thr", v("a5") || 10);
  fd.append("colors", v("a6") || "Black");
  fd.append("sizes", JSON.stringify(sizes));
  const file = $("#aImg").files[0];
  if (file) fd.append("image", file);

  try {
    await apiCall("/api/products", { method: "POST", body: fd });
    cm();
    toast("Product added to catalog!", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Could Not Add Product", type: "er" });
  }
}

function mxM(id) {
  const p = pr(id);
  M(
    `<div class="g mb" style="width:min(620px,100%)"><h2 style="margin-top:0">${E(p.name)} <small class="mu">${E(p.sku)}</small></h2>` +
      (p.img ? `<img src="${E(p.img)}" style="width:100%;max-height:180px;object-fit:cover;border-radius:14px;margin-bottom:10px">` : "") +
      `<div class="sc"><table><tr><th>Color${SZ.map((s) => `<th>${s}`).join("")}</tr>` +
      p.cols
        .map(
          (c) =>
            `<tr><td>${E(c)}${SZ.map(
              (s) =>
                `<td><input style="width:56px;padding:4px" type="number" min="0" value="${p.v[c + "|" + s] || 0}" onchange="matrixEdit(${id},'${c.replace(/'/g, "\\'")}','${s}',this.value,${p.v[c + "|" + s] || 0})">`
            ).join("")}</tr>`
        )
        .join("") +
      `</table></div>` +
      `<div class="fr" style="margin-top:14px">` +
      fld("Product Name", "ep_name", "text", p.name) +
      fld("Category", "ep_cat", "text", p.cat) +
      (isAdmin() ? fld("Cost Price (COGS)", "ep_cost", "number", p.cost) : "") +
      fld("Selling Price", "ep_price", "number", p.price) +
      fld("Low-Stock Alert At", "ep_thr", "number", p.thr) +
      fld("Colorways (comma separated)", "ep_cols", "text", (p.cols || []).join(", ")) +
      `</div>` +
      `<label class="mu" style="display:grid;gap:4px;margin:8px 0;font-size:11px;font-weight:600">Change Product Photo<input type="file" accept="image/*" onchange="uploadProdPhoto(${id}, this.files[0])"></label>` +
      `<p class="mu">Total ${tot(p)} units across all variants.</p>` +
      `<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between">` +
      `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn s" onclick="arP(${id})">${p.arch ? "Restore" : "Archive"}</button>${isAdmin() ? `<button class="btn s er" onclick="delP(${id})">Delete</button>` : ""}</div>` +
      `<div style="display:flex;gap:8px"><button class="btn s" onclick="cm();draw()">Close</button><button class="btn" onclick="saveProdDetails(${id})">Save Details</button></div>` +
      `</div></div>`
  );
}

async function saveProdDetails(id) {
  const payload = {
    name: v("ep_name").trim(),
    cat: v("ep_cat").trim(),
    price: +v("ep_price") || 0,
    thr: +v("ep_thr") || 0,
    colors: v("ep_cols"),
  };
  if (isAdmin() && $("#ep_cost")) payload.cost = +v("ep_cost") || 0;
  if (!payload.name) return showAlert("Product name cannot be empty.", { title: "Invalid Name", type: "wn" });

  try {
    await apiCall(`/api/products/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
    toast("Product details saved!", "ok");
    await refreshData();
    mxM(id);
  } catch (err) {
    showAlert(err.message, { title: "Update Failed", type: "er" });
  }
}

async function matrixEdit(id, color, size, newVal, oldVal) {
  const delta = Number(newVal) - Number(oldVal);
  if (!delta) return;
  try {
    await apiCall(`/api/products/${id}/stock`, { method: "POST", body: JSON.stringify({ color, size, delta, note: "Matrix edit" }) });
    toast("Stock updated", "ok");
    await refreshData();
    mxM(id);
  } catch (err) {
    showAlert(err.message, { title: "Update Failed", type: "er" });
  }
}

async function updateProd(id, patch) {
  try {
    await apiCall(`/api/products/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
    toast("Product updated", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Update Failed", type: "er" });
  }
}

async function uploadProdPhoto(id, file) {
  if (!file) return;
  const fd = new FormData();
  fd.append("image", file);
  try {
    await apiCall(`/api/products/${id}`, { method: "PATCH", body: fd });
    toast("Photo updated", "ok");
    await refreshData();
    mxM(id);
  } catch (err) {
    showAlert(err.message, { title: "Upload Failed", type: "er" });
  }
}

async function arP(id) {
  const p = pr(id);
  await updateProd(id, { archived: !p.arch });
  cm();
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
    return showAlert("You need at least one active product before adjusting stock.", {
      title: "Add a Product First",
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

function rf() { $("#r2").innerHTML = opts(pr(v("r1")).cols); }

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

/* ==================== ORDERS (CREATE + FULL EDIT + WHATSAPP) ==================== */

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

  // Auto-fill empty fields cleanly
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
    return showAlert("Add at least one product to your inventory before creating a new order.", {
      title: "Add a Product First",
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
      `<label>Phone (07…) <small class="mu">auto-fills repeat customers</small><input id="o2" type="tel" placeholder="077 123 4567" oninput="checkRepeatCustomer(this.value)"></label>` +
      `<label>WhatsApp number<input id="o12" type="tel" placeholder="077 123 4567" oninput="checkRepeatCustomer(this.value)"></label>` +
      `</div>` +
      `<div class="fr">${fld("Customer Name", "o1")}${pop("Channel", "o4", opts(CH))}</div>` +
      `${fld("Delivery Address", "o3")}` +
      `<div class="fr">${pop("Payment", "o5", opts(["COD", "Bank Transfer", "Card/BNPL"]))}${pop("Product", "o6", popt(), 'onchange="of()"')}${pop("Colorway", "o7", "")}${pop("Size", "o8", opts(SZ))}${fld("Qty", "o9", "number", 1)}${fld("Delivery fee", "o10", "number", 350)}${fld("Discount", "o11", "number", 0)}</div>` +
      `<button type="button" class="btn s sm" onclick="addI()">+ Add item to order</button><div id="oi" style="margin:10px 0"></div>`,
    "addO()"
  );
  of();
}

function of() { $("#o7").innerHTML = opts(pr(v("o6")).cols); }

function renderOrderItems() {
  const el = $("#oi");
  if (!el) return;
  el.innerHTML = OI.map(
    (i, idx) =>
      `<div class="rw"><span>${E(pr(i.p).name)} · ${i.s}/${E(i.c)} ×${i.q}</span><span><b>${fm(i.pr * i.q)}</b> <button type="button" class="btn sm s" onclick="rmOrderItem(${idx})">✕</button></span></div>`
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
    toast(`Order ${res.order_code} created!`, "ok");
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
    toast(`Order ${code} updated!`, "ok");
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
    restock = await showConfirm("This order was marked as Returned. Restock these items back into inventory?", {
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
      const waUrl = updatedOrder ? buildStatusWhatsAppUrl(updatedOrder, newStatus) : "";
      if (waUrl) {
        const sendWa = await showConfirm(`Order ${code} is now ${ST[newStatus]}. Send a WhatsApp update to ${updatedOrder.cust}?`, {
          title: "Notify Customer on WhatsApp",
          confirmText: "Send WhatsApp",
          cancelText: "Skip",
        });
        if (sendWa) window.open(waUrl, "_blank", "noopener");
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

// Half-A4 (A5 Landscape) Courier Label — fits 2 per A4 sheet cleanly
function lblH(o, forHalfA4 = false) {
  const s = sh();
  const seedStr = (o.trk || o.id) + o.id;
  const b = [...seedStr].map((c) => (c.charCodeAt(0) % 3) + 1);
  const boxStyle = forHalfA4
    ? "font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#000;border:2px solid #000;border-radius:8px;padding:14px 18px;width:100%;height:100%;background:#fff;display:flex;flex-direction:column;justify-content:space-between"
    : "font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#000;border:2px solid #000;border-radius:10px;padding:16px 18px;width:100%;max-width:560px;margin:0 auto;background:#fff;display:flex;flex-direction:column;gap:10px";

  return (
    `<div style="${boxStyle}">` +
      // Top Sender + Courier Header
      `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;border-bottom:2px solid #000;padding-bottom:8px">` +
        `<div>` +
          `<div style="font-size:10px;letter-spacing:0.12em;font-weight:700;color:#444">FROM</div>` +
          `<div style="font-size:16px;font-weight:800">${E(s.name)} <span style="font-weight:600;font-size:13px">· ${E(s.phone)}</span></div>` +
          `<div style="font-size:11.5px;color:#222;margin-top:2px">${E(s.addr)}</div>` +
        `</div>` +
        `<div style="text-align:right;flex-shrink:0">` +
          `<div style="display:inline-block;padding:3px 10px;background:#000;color:#fff;font-size:11px;font-weight:800;letter-spacing:0.06em;border-radius:4px">${E(o.courier).toUpperCase()}</div>` +
          `<div style="font-size:13px;font-weight:800;margin-top:4px">${o.id}</div>` +
          `<div style="font-size:11px;color:#333">${o.date}</div>` +
        `</div>` +
      `</div>` +

      // Middle Recipient + COD Box
      `<div style="display:grid;grid-template-columns:1.45fr 1fr;gap:14px;align-items:stretch;padding:6px 0">` +
        `<div>` +
          `<div style="font-size:10px;letter-spacing:0.12em;font-weight:700;color:#444">DELIVER TO</div>` +
          `<div style="font-size:21px;font-weight:800;line-height:1.15;margin-top:2px">${E(o.cust)}</div>` +
          `<div style="font-size:14.5px;margin-top:4px;line-height:1.35">${E(o.addr || "—")}</div>` +
          `<div style="font-size:17px;font-weight:800;margin-top:6px">Tel: ${E(o.phone)}</div>` +
        `</div>` +
        `<div style="border:2px solid #000;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:center;text-align:center;background:#f7f7f7">` +
          `<div style="font-size:10.5px;letter-spacing:0.1em;font-weight:800">${o.pay === "COD" ? "COLLECT CASH (COD)" : "PREPAID · DO NOT COLLECT"}</div>` +
          `<div style="font-size:24px;font-weight:800;margin-top:4px">${o.pay === "COD" ? fm(ot(o)) : fm(0)}</div>` +
          `<div style="font-size:10.5px;color:#333;margin-top:3px">${E(o.pay)}</div>` +
        `</div>` +
      `</div>` +

      // Bottom Items + Barcode Strip
      `<div style="border-top:2px solid #000;padding-top:8px;display:flex;justify-content:space-between;align-items:flex-end;gap:14px">` +
        `<div style="font-size:12px;line-height:1.45;flex:1">` +
          `<div style="font-size:9.5px;letter-spacing:0.1em;font-weight:700;color:#444;margin-bottom:2px">PACKAGE CONTENTS</div>` +
          o.items.map((i) => `<b>${i.q}×</b> ${E(i.name || pr(i.p).name)} (${E(i.s)}/${E(i.c)})`).join(" &nbsp;·&nbsp; ") +
        `</div>` +
        `<div style="text-align:center;flex-shrink:0">` +
          `<div style="display:flex;justify-content:center;height:34px">${b.map((w, i) => `<i style="display:block;width:${w * 2}px;background:${i % 2 ? "#fff" : "#000"}"></i>`).join("")}</div>` +
          `<div style="font-size:11.5px;font-weight:800;letter-spacing:0.06em;margin-top:3px">${E(o.trk || o.id)}</div>` +
        `</div>` +
      `</div>` +
    `</div>`
  );
}


// Build Combined A4 Courier Labels Sheet (Exact 2 Labels per A4 Page with Cut Line)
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
  toast(`Downloaded ${codes.length} label(s) combined on ${sheetCount} A4 sheet(s)`, "ok");
}

function switchDocTab(id, tab) {
  DOC_TAB = tab;
  invM(id);
}

function invM(id) {
  const o = S.O.find((x) => x.id === id);
  if (!o) return;
  const ph = waN(o.wa || o.phone);
  const bkStr = bankText();
  const tx = `Hi ${o.cust}, your ${sh().name} order ${o.id}: ${o.items.map((i) => `${i.q}× ${i.name || pr(i.p).name} (${i.s}/${i.c})`).join(", ")}. Delivery ${fm(o.ship || 0)}. Total ${fm(ot(o))}${o.pay === "COD" ? " (cash on delivery)" : o.pay === "Bank Transfer" && bkStr ? "\n\nBank Transfer Details:\n" + bkStr.replace(/ \| /g, "\n") : ""}.${o.trk ? "\nTracking: " + o.courier + " " + o.trk : ""}\nThank you!`;
  const statusWa = buildStatusWhatsAppUrl(o, o.st);
  const isInv = DOC_TAB !== "lbl";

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

      `<div class="ord-split">` +
        `<div class="ord-side">` +
          `<label>Order Status<select onchange="mv('${o.id}',+this.value).then(()=>invM('${o.id}'))">${ST.map((s, i) => `<option value="${i}" ${i === o.st ? "selected" : ""}>${s}</option>`).join("")}</select></label>` +
          `<label>Courier Service<select onchange="patchOrder('${o.id}',{courier:this.value},true)">${["Pronto", "Domex", "Koombiyo", "PromptX", "Other"].map((c) => `<option ${c === o.courier ? "selected" : ""}>${c}</option>`).join("")}</select></label>` +
          `<label>Tracking Number<input value="${E(o.trk)}" placeholder="e.g. TRK480210" onchange="patchOrder('${o.id}',{trk:this.value},true)"></label>` +
          `<label>WhatsApp Number<input value="${E(o.wa || o.phone)}" placeholder="077 123 4567" onchange="patchOrder('${o.id}',{wa:this.value},true)"></label>` +

          `<div style="height:1px;background:var(--gb);margin:2px 0"></div>` +
          `<a class="btn" target="_blank" rel="noopener" onclick="if(!'${ph}'){event.preventDefault();showAlert('Please enter a valid Sri Lankan WhatsApp number (07x xxx xxxx) first.',{title:'Missing WhatsApp Number',type:'wn'})}" href="https://wa.me/${ph}?text=${encodeURIComponent(tx)}">WhatsApp Invoice</a>` +
          (statusWa ? `<a class="btn s" target="_blank" rel="noopener" href="${statusWa}">Send "${ST[o.st]}" Update</a>` : "") +

          `<div class="ord-act-grid">` +
            `<button type="button" class="btn s sm" onclick="printDoc('${o.id}','inv')">Print A4 Invoice</button>` +
            `<button type="button" class="btn s sm" onclick="printDoc('${o.id}','lbl')">Print Label</button>` +
            `<button type="button" class="btn s sm" onclick="dl('${o.id}','inv')">Save Invoice</button>` +
            `<button type="button" class="btn s sm" onclick="dl('${o.id}','lbl')">Save Label</button>` +
          `</div>` +

          `<div style="height:1px;background:var(--gb);margin:2px 0"></div>` +
          `<div class="ord-act-grid">` +
            `<button type="button" class="btn s sm" onclick="editOrdM('${o.id}')">Edit Details</button>` +
            (o.st < 5 ? `<button type="button" class="btn s sm" onclick="exchM('${o.id}')">Size Exchange</button>` : `<button type="button" class="btn s sm" onclick="copyTrackLink('${o.id}')">Track Link</button>`) +
          `</div>` +
          (o.st < 5 ? `<button type="button" class="btn s sm" onclick="copyTrackLink('${o.id}')">Copy Public Tracking Link</button>` : "") +
          `<div class="ord-act-grid">` +
            `<button type="button" class="btn s sm" onclick="cancelOrderPrompt('${o.id}')">Cancel Order</button>` +
            (isAdmin() ? `<button type="button" class="btn s sm er" onclick="delOrder('${o.id}')">Delete</button>` : `<span></span>`) +
          `</div>` +
        `</div>` +

        `<div class="ord-stage">` +
          `<div class="ord-stage-bar">` +
            `<span class="tabs">` +
              `<span class="${isInv ? "on" : ""}" onclick="switchDocTab('${o.id}','inv')">Invoice Preview</span>` +
              `<span class="${!isInv ? "on" : ""}" onclick="switchDocTab('${o.id}','lbl')">Courier Label</span>` +
            `</span>` +
            `<button type="button" class="btn sm" onclick="printDoc('${o.id}','${isInv ? "inv" : "lbl"}')">Print ${isInv ? "A4 Invoice" : "Half-A4 Label"}</button>` +
          `</div>` +
          `<div class="paper-sheet ${isInv ? "" : "is-lbl"}">${isInv ? invH(o, false) : lblH(o, false)}</div>` +
        `</div>` +
      `</div>` +
    `</div>`
  );
}

/* ==================== FINANCE, CUSTOMERS, SUPPLIERS, PLANNER, USERS ==================== */

async function settle(code) {
  try {
    await apiCall("/api/orders/settle-cod", { method: "POST", body: JSON.stringify({ code: code || null }) });
    toast(code ? `COD settled for ${code}` : "All COD settled!", "ok");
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
    `<button class="btn s sm" onclick="$('#dr').classList.remove('on')">Close ✕</button>` +
    `<h2>${E(c.n)}</h2><div class="mu">${c.ph} · ${E(c.city)}</div>` +
    `<p>${c.vip ? '<span class="pill ok">VIP / Repeat</span> ' : ""}${c.risk ? '<span class="pill er">High Return Risk</span>' : ""}</p>` +
    `<h3>Order history</h3>` +
    c.o.map((o) => `<div style="padding:6px 0;border-bottom:1px solid var(--gb);cursor:pointer" onclick="invM('${o.id}')">${o.id} · ${o.date} · <b>${fm(ot(o))}</b> <span class="pill">${ST[o.st]}</span></div>`).join("") +
    `<h3>Notes</h3><textarea rows="4" onchange="saveNote('${c.ph}',this.value)">${E(S.notes[c.ph] || "")}</textarea>`;
  $("#dr").classList.add("on");
}

async function saveNote(phone, note) {
  try {
    await apiCall(`/api/notes/${encodeURIComponent(phone)}`, { method: "PUT", body: JSON.stringify({ note }) });
    S.notes[phone] = note;
    toast("Customer note saved", "ok");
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
  const ok = await showConfirm("Delete this supplier? (Suppliers with existing purchase batches cannot be deleted.)", {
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
    return showAlert("Add at least one supplier before creating a purchase batch.", {
      title: "Add a Supplier First",
      type: "wn",
      actionText: "+ Add Supplier",
      onAction: () => supM(),
      okText: "Close",
    });
  }
  if (!S.P.some((p) => !p.arch)) {
    return showAlert("Add at least one product before creating a purchase batch.", {
      title: "Add a Product First",
      type: "wn",
      actionText: "+ Add Product",
      onAction: () => prdM(),
      okText: "Close",
    });
  }
  mdl(
    "New Purchase Batch",
    `<div class="fr">${pop("Supplier", "b1", S.sup.map((s) => `<option value="${s.id}">${E(s.name)}</option>`).join(""))}${pop("Product", "b6", popt(), 'onchange="bf()"')}${pop("Colorway", "b7", "")}${fld("Total cost", "b3", "number")}${fld("Advance paid", "b4", "number", 0)}${fld("Expected date", "b5", "date", dd(7))}</div>` +
      `<small class="mu">Pieces per size</small><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px 0 12px">${SZ.map((s) => `<label class="mu">${s}<input type="number" min="0" id="y${s}" value="0"></label>`).join("")}</div>`,
    "addB()"
  );
  bf();
}

function bf() { $("#b7").innerHTML = opts(pr(v("b6")).cols); }

async function addB() {
  const sizes = {};
  SZ.forEach((s) => { const n = +v("y" + s) || 0; if (n) sizes[s] = n; });
  try {
    await apiCall("/api/batches", {
      method: "POST",
      body: JSON.stringify({ supplier_id: +v("b1"), product_id: +v("b6"), color: v("b7"), sizes, cost: +v("b3") || 0, adv: +v("b4") || 0, eta: v("b5") }),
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
    updateCost = await showConfirm("Mark batch as received and also update the product's unit cost price from this batch?", {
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

function evEditM(id) {
  const e = S.ev.find((x) => x.id == id);
  if (!e) return;
  M(
    `<div class="g mb">` +
      `<h2 style="margin-top:0">Edit Scheduled Event</h2>` +
      `<div class="fr">` +
        fld("Title", "ep_t", "text", e.t) +
        pop("Type", "ep_ty", Object.keys(EVC).map((k) => `<option ${k === e.ty ? "selected" : ""}>${E(k)}</option>`).join("")) +
        fld("Date", "ep_d", "date", e.d) +
      `</div>` +
      `<div style="display:flex;justify-content:space-between;gap:8px;margin-top:14px">` +
        `<button type="button" class="btn s er" onclick="cm();evDel(${e.id})">Delete Event</button>` +
        `<div style="display:flex;gap:8px"><button type="button" class="btn s" onclick="cm()">Cancel</button><button type="button" class="btn" onclick="saveEvEdit(${e.id})">Save Changes</button></div>` +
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
    toast("Team member added!", "ok");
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
  const ok = await showConfirm("This will permanently clear ALL products, orders, expenses, suppliers, and logs from MySQL. Users & Shop settings will be kept.", {
    title: "Clear All Shop Data?",
    confirmText: "Yes, Clear Everything",
    danger: true,
  });
  if (!ok) return;
  try {
    await apiCall("/api/admin/clear", { method: "POST" });
    sessionStorage.removeItem("mv_cache");
    window.location.href = "/inventory";
  } catch (err) {
    showAlert(err.message, { title: "Clear Failed", type: "er" });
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
    toast("Team member updated!", "ok");
    await refreshData();
  } catch (err) {
    showAlert(err.message, { title: "Update Failed", type: "er" });
  }
}

/* ==================== SIZE / COLOR EXCHANGE ==================== */

function exchM(code) {
  const o = S.O.find((x) => x.id === code);
  if (!o || !o.items.length) return;
  const itemOpts = o.items
    .map((i, idx) => `<option value="${idx}">${E(i.name || pr(i.p).name)} — Current: ${E(i.c)} / ${E(i.s)} (×${i.q})</option>`)
    .join("");

  mdl(
    `Size / Color Exchange · ${o.id}`,
    `<p class="mu" style="margin:0 0 10px;font-size:12.5px">The current item will be returned to stock and the new size/color will be deducted automatically.</p>` +
      `<div class="fr" style="grid-template-columns:1fr">${pop("Select Order Item", "ex_item", itemOpts, `onchange="exchRefresh('${o.id}')"`)}</div>` +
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
  $("#ex_col").innerHTML = opts(prod.cols && prod.cols.length ? prod.cols : [item.c]);
  $("#ex_col").value = item.c;
  $("#ex_sz").value = item.s;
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
        ? `<span class="wn">Choose a different color or size to exchange.</span>`
        : ok
        ? `<span class="ok">Available in stock: <b>${have}</b> unit(s) (needs ${item.q}).</span>`
        : `<span class="er">Insufficient stock: only <b>${have}</b> unit(s) available (needs ${item.q}).</span>`;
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
    navigator.clipboard.writeText(url).then(() => toast("Tracking link copied!", "ok"));
  } else {
    showAlert(url, { title: "Public Tracking Link", type: "ok" });
  }
}

/* ==================== BULK COURIER LABELS PRINT & COURIER CSV ==================== */

function printBulkLabels(codes) {
  const list = S.O.filter((o) => codes.includes(o.id));
  if (!list.length) return showAlert("Select at least one order first.", { title: "No Orders Selected", type: "wn" });

  const pages = list
    .map((o, idx) => `<div style="${idx < list.length - 1 ? "page-break-after:always;break-after:page;" : ""}padding:8px;display:flex;justify-content:center">${lblH(o)}</div>`)
    .join("");

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Bulk Labels (${list.length})</title><link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet"><style>@page{size:100mm 150mm;margin:4mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;background:#fff}</style></head><body>${pages}</body></html>`;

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