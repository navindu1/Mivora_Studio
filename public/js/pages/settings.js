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