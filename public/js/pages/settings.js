const CURRENCIES = [
  { code: "LKR", label: "LKR — Sri Lankan Rupee" },
  { code: "Rs.", label: "Rs. — Sri Lankan Rupee" },
  { code: "$",   label: "$ — US Dollar (USD)" },
  { code: "£",   label: "£ — British Pound (GBP)" },
  { code: "€",   label: "€ — Euro (EUR)" },
];

let SET_TAB = "profile";

function switchSetTab(tab) {
  if (SET_TAB === tab) return;
  if (window.MVMotion) {
    MVMotion.transition(() => {
      SET_TAB = tab;
      draw();
    });
  } else {
    SET_TAB = tab;
    draw();
  }
}

function renderSettings() {
  const s = sh();
  const curVal = S.cur || "LKR";
  const f = (l, id, val, ph = "") => `<label class="mu">${l}<input id="${id}" value="${E(val)}" placeholder="${E(ph)}"></label>`;
  const curOpts = CURRENCIES.map(
    (c) => `<option value="${c.code}" ${c.code === curVal ? "selected" : ""}>${c.label}</option>`
  ).join("");

  const tabsHtml =
    `<div class="g page-bar"><span class="tabs">` +
      `<span class="${SET_TAB === "profile" ? "on" : ""}" onclick="switchSetTab('profile')">Profile</span>` +
      `<span class="${SET_TAB === "bank" ? "on" : ""}" onclick="switchSetTab('bank')">Bank Account</span>` +
      `<span class="${SET_TAB === "hub" ? "on" : ""}" onclick="switchSetTab('hub')">Link Hub</span>` +
      `<span class="${SET_TAB === "team" ? "on" : ""}" onclick="switchSetTab('team')">Team &amp; Access</span>` +
      `<span class="${SET_TAB === "data" ? "on" : ""}" onclick="switchSetTab('data')">Data &amp; Backup</span>` +
    `</span></div>`;

  let bodyHtml = "";
  if (SET_TAB === "profile") {
    bodyHtml =
      `<div class="g card"><h3>Studio Profile</h3>` +
      `<div class="fr">` +
        f("Shop Name", "sh_name", s.name, "Mivora") +
        f("Phone", "sh_phone", s.phone, "077 123 4567") +
        f("Address", "sh_addr", s.addr, "Colombo, Sri Lanka") +
        `<label class="mu">Currency<select id="sh_cur">${curOpts}</select></label>` +
      `</div>` +
      f("Invoice Footer Note", "sh_note", s.note, "Thank you for choosing Mivora. Wear your aura.") +
      `<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">` +
        `<button type="button" class="btn" onclick="saveShopSettings()">Save Changes</button>` +
        `<button type="button" class="btn s" onclick="pwdM()">Change Password</button>` +
      `</div></div>`;
  } else if (SET_TAB === "bank") {
    bodyHtml =
      `<div class="g card"><h3>Bank Account Details</h3>` +
      `<div class="fr">` +
        f("Bank Name", "sh_bname", s.bank_name, "Commercial Bank") +
        f("Branch", "sh_bbranch", s.bank_branch, "Colombo 07") +
        f("Account Name", "sh_baccname", s.bank_acc_name, "Mivora Studio") +
        f("Account Number", "sh_baccno", s.bank_acc_no, "8001234567") +
      `</div>` +
      `<div style="margin-top:14px"><button type="button" class="btn" onclick="saveShopSettings()">Save Bank Details</button></div></div>`;
  } else if (SET_TAB === "hub") {
    if (!HUB && !HUB_LOADING && !HUB_ERR) hubLoad();
    bodyHtml = renderHubTab();
  } else if (SET_TAB === "team") {
    bodyHtml =
      `<div class="g card sc"><h3>Team &amp; Access <button type="button" class="btn sm" onclick="userM()">+ Add Member</button></h3>` +
      `<table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Actions</th></tr></thead><tbody>${S.users
        .map(
          (u) =>
            `<tr><td><b>${E(u.name)}</b></td><td>${E(u.email)}</td><td><span class="pill ${u.role === "admin" ? "ok" : ""}">${E(u.role)}</span></td><td>${
              u.id === S.user.id
                ? `<span class="mu">Current</span>`
                : `<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn sm s" onclick="editUserM(${u.id})">Edit</button><button type="button" class="btn sm s er" onclick="delUser(${u.id})">Remove</button></div>`
            }</td></tr>`
        )
        .join("")}</tbody></table></div>`;
  } else {
    bodyHtml =
      `<div class="g card"><h3>Data Management</h3><div style="display:flex;gap:8px;flex-wrap:wrap">` +
        `<a class="btn" href="/api/admin/backup">Export Backup</a>` +
        `<button type="button" class="btn s" onclick="$('#bkFile').click()">Restore Backup</button>` +
        `<input id="bkFile" type="file" accept="application/json,.json" style="display:none" onchange="restoreBackupFile(this)">` +
        `<button type="button" class="btn s" onclick="csv('o')">Orders CSV</button>` +
        `<button type="button" class="btn s" onclick="csv('s')">Stock CSV</button>` +
        `<button type="button" class="btn s er" onclick="fresh()">Reset Data</button>` +
      `</div></div>`;
  }

  return tabsHtml + bodyHtml;
}

/* ==================== LINK HUB ==================== */

let HUB = null;
let HUB_LOADING = false;
let HUB_ERR = "";
let HUB_FORM = { id: null, icon: "link", icon_url: null };

const hubIcon = (key) => (window.HUB_ICONS ? HUB_ICONS.svg(key) : "");

async function hubLoad() {
  HUB_LOADING = true;
  HUB_ERR = "";
  try {
    HUB = await apiCall("/api/hub");
  } catch (err) {
    HUB_ERR = err.message || "Could not load Link Hub";
  } finally {
    HUB_LOADING = false;
    if (SET_TAB === "hub") draw();
  }
}

// Keep whatever is typed in the profile fields before any re-draw
function hubCapture() {
  if (!HUB || !$("#hb_title")) return;
  Object.assign(HUB.settings, {
    title: $("#hb_title").value,
    tagline: $("#hb_tag").value,
    bio: $("#hb_bio").value,
    footer: $("#hb_foot").value,
  });
}

function renderHubTab() {
  if (HUB_ERR) {
    return `<div class="g card"><h3>Link Hub</h3><p class="er">${E(HUB_ERR)}</p><button type="button" class="btn s" onclick="HUB_ERR='';HUB=null;draw()">Retry</button></div>`;
  }
  if (!HUB) return `<div class="g card"><h3>Link Hub</h3><p class="mu">Loading…</p></div>`;

  const st = HUB.settings;
  const pageUrl = location.origin + "/links";

  const urlCard =
    `<div class="g card"><h3>Your Link Page</h3>` +
    `<p class="mu" style="margin:0 0 10px">Share this link, or use it to generate your QR code.</p>` +
    `<div class="hub-url"><input id="hb_url" readonly value="${E(pageUrl)}">` +
    `<button type="button" class="btn s sm" onclick="hubCopyUrl(this)">Copy</button>` +
    `<a class="btn sm" href="/links" target="_blank" rel="noopener">Open ↗</a></div></div>`;

  const profileCard =
    `<div class="g card"><h3>Page Profile</h3>` +
    `<p class="mu" style="margin:-4px 0 14px">Your Link Hub automatically uses the logo that matches the active studio theme.</p>` +
    `<div class="fr">` +
      `<label>Page Title<input id="hb_title" value="${E(st.title)}" maxlength="120"></label>` +
      `<label>Tagline<input id="hb_tag" value="${E(st.tagline || "")}" maxlength="160" placeholder="Wear Your Aura"></label>` +
    `</div>` +
    `<div class="hub-f"><label>Short Bio<textarea id="hb_bio" rows="2" maxlength="400" placeholder="A line about your brand">${E(st.bio || "")}</textarea></label></div>` +
    `<div class="hub-f"><label>Footer Text<input id="hb_foot" value="${E(st.footer || "")}" maxlength="160" placeholder="© Mivora Studio"></label></div>` +
    `<div style="margin-top:14px"><button type="button" class="btn" onclick="hubSaveProfile()">Save Profile</button></div></div>`;

  const rows = HUB.links
    .map((l, i) => {
      const ic = l.icon_url ? `<img src="${E(l.icon_url)}" alt="">` : hubIcon(l.icon);
      return (
        `<div class="hub-row ${l.active ? "" : "off"}">` +
        `<span class="hub-ic">${ic}</span>` +
        `<div class="hub-tx"><div class="hub-name"><b>${E(l.label)}</b>${l.featured ? `<span class="pill ok">Featured</span>` : ""}</div>` +
        `<small>${E(l.url)}</small></div>` +
        `<div class="hub-acts">` +
        `<button type="button" class="hub-sw ${l.active ? "on" : ""}" onclick="hubToggle(${l.id},${!l.active})" aria-label="${l.active ? "Hide" : "Show"} link" title="${l.active ? "Visible" : "Hidden"}"><i></i></button>` +
        `<button type="button" class="btn s sm" ${i === 0 ? "disabled" : ""} onclick="hubMove(${l.id},-1)" aria-label="Move up">↑</button>` +
        `<button type="button" class="btn s sm" ${i === HUB.links.length - 1 ? "disabled" : ""} onclick="hubMove(${l.id},1)" aria-label="Move down">↓</button>` +
        `<button type="button" class="btn s sm" onclick="hubLinkM(${l.id})">Edit</button>` +
        `<button type="button" class="btn s sm er" onclick="hubDelete(${l.id})">Delete</button>` +
        `</div></div>`
      );
    })
    .join("");

  const linksCard =
    `<div class="g card"><h3>Links <button type="button" class="btn sm" onclick="hubLinkM()">+ Add Link</button></h3>` +
    (rows || `<p class="mu">No links yet. Tap “Add Link” to create your first one.</p>`) +
    `</div>`;

  return urlCard + profileCard + linksCard;
}

function hubCopyUrl(btn) {
  const val = location.origin + "/links";
  (navigator.clipboard ? navigator.clipboard.writeText(val) : Promise.reject()).then(
    () => { const t = btn.textContent; btn.textContent = "Copied ✓"; setTimeout(() => (btn.textContent = t), 1500); },
    () => { $("#hb_url").select(); toast("Press Ctrl/Cmd + C to copy", "ok"); }
  );
}

async function hubUpload(input, kind) {
  const file = input.files && input.files[0];
  input.value = "";
  if (!file) return;
  const fd = new FormData();
  fd.append("image", file);
  try {
    toast("Uploading…", "ok");
    const r = await apiCall("/api/hub/upload", { method: "POST", body: fd });
    if (kind === "logo") {
      hubCapture();
      HUB.settings.logo_url = r.url;
      draw();
      toast("Logo uploaded — tap Save Profile to publish", "ok");
    } else {
      HUB_FORM.icon_url = r.url;
      hubRefreshFormIcon();
    }
  } catch (err) {
    showAlert(err.message, { title: "Upload Failed", type: "er" });
  }
}

async function hubSaveProfile() {
  hubCapture();
  const st = HUB.settings;
  try {
    await apiCall("/api/hub/settings", {
      method: "PUT",
      body: JSON.stringify({ title: st.title, tagline: st.tagline, bio: st.bio, footer: st.footer }),
    });
    toast("Link page updated", "ok");
  } catch (err) {
    toast(err.message, "er");
  }
}

async function hubToggle(id, active) {
  try {
    await apiCall(`/api/hub/links/${id}`, { method: "PATCH", body: JSON.stringify({ active }) });
    const l = HUB.links.find((x) => x.id === id);
    if (l) l.active = active;
    hubCapture();
    draw();
  } catch (err) {
    toast(err.message, "er");
  }
}

async function hubMove(id, dir) {
  const i = HUB.links.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= HUB.links.length) return;
  hubCapture();
  const arr = HUB.links.slice();
  [arr[i], arr[j]] = [arr[j], arr[i]];
  const prev = HUB.links;
  HUB.links = arr;
  draw();
  try {
    await apiCall("/api/hub/links/reorder", { method: "POST", body: JSON.stringify({ ids: arr.map((x) => x.id) }) });
  } catch (err) {
    HUB.links = prev;
    draw();
    toast(err.message, "er");
  }
}

async function hubDelete(id) {
  const l = HUB.links.find((x) => x.id === id);
  const ok = await showConfirm(`Remove “${l ? l.label : "this link"}” from your link page?`, {
    title: "Delete Link",
    confirmText: "Delete",
    danger: true,
  });
  if (!ok) return;
  try {
    await apiCall(`/api/hub/links/${id}`, { method: "DELETE" });
    HUB.links = HUB.links.filter((x) => x.id !== id);
    hubCapture();
    draw();
    toast("Link removed", "ok");
  } catch (err) {
    toast(err.message, "er");
  }
}

function hubRefreshFormIcon() {
  const box = $("#hf_prev");
  if (box) box.innerHTML = HUB_FORM.icon_url ? `<img src="${E(HUB_FORM.icon_url)}" alt="">` : hubIcon(HUB_FORM.icon);
  const rm = $("#hf_rm");
  if (rm) rm.style.display = HUB_FORM.icon_url ? "" : "none";
  document.querySelectorAll(".hub-pick button").forEach((b) => b.classList.toggle("on", !HUB_FORM.icon_url && b.dataset.k === HUB_FORM.icon));
}

function hubPickIcon(key) {
  HUB_FORM.icon = key;
  HUB_FORM.icon_url = null;
  hubRefreshFormIcon();
}

function hubClearCustomIcon() {
  HUB_FORM.icon_url = null;
  hubRefreshFormIcon();
}

function hubLinkM(id) {
  const l = id ? HUB.links.find((x) => x.id === id) : null;
  HUB_FORM = { id: l ? l.id : null, icon: l ? l.icon : "link", icon_url: l ? l.icon_url : null };
  const pick = Object.entries(HUB_ICONS.ICONS)
    .map(([k, i]) => `<button type="button" data-k="${k}" title="${E(i.label)}" onclick="hubPickIcon('${k}')">${hubIcon(k)}</button>`)
    .join("");
  mdl(
    l ? "Edit Link" : "Add Link",
    `<div class="hub-f"><label>Link Name<input id="hf_label" value="${E(l ? l.label : "")}" maxlength="120" placeholder="Instagram"></label></div>` +
      `<div class="hub-f"><label>Description (optional)<input id="hf_sub" value="${E(l ? l.sub : "")}" maxlength="160" placeholder="New drops &amp; behind the scenes"></label></div>` +
      `<div class="hub-f"><label>URL<input id="hf_url" value="${E(l ? l.url : "")}" placeholder="https://instagram.com/yourname"></label>` +
      `<small class="mu">WhatsApp: https://wa.me/94771234567 · Call: tel:+94771234567 · Email: mailto:you@mail.com</small></div>` +
      `<div class="hub-f"><span class="hub-lbl">Icon</span>` +
      `<div class="hub-iconrow"><span class="hub-ic" id="hf_prev"></span>` +
      `<button type="button" class="btn s sm" onclick="$('#hf_file').click()">Upload own icon</button>` +
      `<button type="button" class="btn s sm er" id="hf_rm" onclick="hubClearCustomIcon()">Remove</button>` +
      `<input id="hf_file" type="file" accept="image/*" style="display:none" onchange="hubUpload(this,'icon')"></div>` +
      `<div class="hub-pick">${pick}</div></div>` +
      `<div class="hub-chks">` +
      `<label class="hub-chk"><input type="checkbox" id="hf_feat" ${l && l.featured ? "checked" : ""}> Highlight this link (gold)</label>` +
      `<label class="hub-chk"><input type="checkbox" id="hf_act" ${!l || l.active ? "checked" : ""}> Show on page</label></div>`,
    "saveHubLink()",
    l ? "Save Changes" : "Add Link"
  );
  hubRefreshFormIcon();
}

async function saveHubLink() {
  const body = {
    label: v("hf_label").trim(),
    sub: v("hf_sub").trim(),
    url: v("hf_url").trim(),
    icon: HUB_FORM.icon,
    icon_url: HUB_FORM.icon_url,
    featured: $("#hf_feat").checked,
    active: $("#hf_act").checked,
  };
  try {
    if (HUB_FORM.id) await apiCall(`/api/hub/links/${HUB_FORM.id}`, { method: "PATCH", body: JSON.stringify(body) });
    else await apiCall("/api/hub/links", { method: "POST", body: JSON.stringify(body) });
    cm();
    hubCapture();
    toast(HUB_FORM.id ? "Link updated" : "Link added", "ok");
    HUB = await apiCall("/api/hub");
    draw();
  } catch (err) {
    showAlert(err.message, { title: "Could Not Save Link", type: "er" });
  }
}

async function saveShopSettings() {
  const s = sh();
  const valOr = (id, fb) => ($("#" + id) ? $("#" + id).value : fb);
  try {
    await apiCall("/api/settings", {
      method: "PUT",
      body: JSON.stringify({
        name: valOr("sh_name", s.name),
        phone: valOr("sh_phone", s.phone),
        addr: valOr("sh_addr", s.addr),
        bank_name: valOr("sh_bname", s.bank_name),
        bank_branch: valOr("sh_bbranch", s.bank_branch),
        bank_acc_name: valOr("sh_baccname", s.bank_acc_name),
        bank_acc_no: valOr("sh_baccno", s.bank_acc_no),
        note: valOr("sh_note", s.note),
        currency: valOr("sh_cur", S.cur || "LKR"),
      }),
    });
    toast("Settings saved", "ok");
    await refreshData();
  } catch (err) {
    toast(err.message, "er");
  }
}

async function restoreBackupFile(input) {
  const file = input.files && input.files[0];
  input.value = "";
  if (!file) return;

  let parsed;
  try {
    const text = await file.text();
    parsed = JSON.parse(text);
    if (!parsed || parsed.app !== "Mivora Studio" || !parsed.tables) {
      throw new Error("Invalid backup file.");
    }
  } catch (err) {
    return showAlert(err.message || "Invalid JSON file.", { title: "Invalid Backup", type: "er" });
  }

  const ok = await showConfirm(
    `Restore studio records from "${file.name}"? Existing catalog, order, and finance records will be replaced.`,
    { title: "Restore Backup?", confirmText: "Restore", danger: true }
  );
  if (!ok) return;

  try {
    await apiCall("/api/admin/restore", { method: "POST", body: JSON.stringify(parsed) });
    sessionStorage.removeItem("mv_cache");
    toast("Backup restored", "ok");
    setTimeout(() => window.location.reload(), 900);
  } catch (err) {
    showAlert(err.message, { title: "Restore Failed", type: "er" });
  }
}

initPage(renderSettings, () => window.MVMotion && MVMotion.syncTabGliders());