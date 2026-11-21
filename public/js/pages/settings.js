const CURRENCIES = [
  { code: "LKR", label: "LKR — Sri Lankan Rupee" },
  { code: "Rs.", label: "Rs. — Sri Lankan Rupee" },
  { code: "$",   label: "$ — US Dollar (USD)" },
  { code: "£",   label: "£ — British Pound (GBP)" },
  { code: "€",   label: "€ — Euro (EUR)" },
];

function renderSettings() {
  const s = sh();
  const curVal = S.cur || "LKR";
  const f = (l, id, val, ph = "") => `<label class="mu">${l}<input id="${id}" value="${E(val)}" placeholder="${E(ph)}"></label>`;
  const curOpts = CURRENCIES.map(
    (c) => `<option value="${c.code}" ${c.code === curVal ? "selected" : ""}>${c.label}</option>`
  ).join("");

  return (
    `<div class="g card"><h3>Studio Profile</h3>` +
    `<div class="fr">` +
      f("Shop Name", "sh_name", s.name, "Mivora") +
      f("Phone", "sh_phone", s.phone, "077 123 4567") +
      f("Address", "sh_addr", s.addr, "Colombo, Sri Lanka") +
      `<label class="mu">Currency<select id="sh_cur">${curOpts}</select></label>` +
    `</div>` +
    f("Invoice Footer Note", "sh_note", s.note, "Thank you for choosing Mivora. Wear your aura.") +
    `<div style="height:1px;background:var(--gb);margin:16px 0"></div>` +
    `<h3 style="margin-bottom:6px">Bank Account Details</h3>` +
    `<div class="fr">` +
      f("Bank Name", "sh_bname", s.bank_name, "Commercial Bank") +
      f("Branch", "sh_bbranch", s.bank_branch, "Colombo 07") +
      f("Account Name", "sh_baccname", s.bank_acc_name, "Mivora Studio") +
      f("Account Number", "sh_baccno", s.bank_acc_no, "8001234567") +
    `</div>` +
    `<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">` +
      `<button class="btn" onclick="saveShopSettings()">Save Changes</button>` +
      `<button class="btn s" onclick="pwdM()">Change Password</button>` +
    `</div></div>` +

    `<div class="g card sc"><h3>Team &amp; Access <button class="btn sm" onclick="userM()">+ Add Member</button></h3>` +
    `<table><tr><th>Name<th>Email<th>Role<th>Actions</tr>${S.users
      .map(
        (u) =>
          `<tr><td><b>${E(u.name)}</b><td>${E(u.email)}<td><span class="pill ${u.role === "admin" ? "ok" : ""}">${E(u.role)}</span><td>${
            u.id === S.user.id
              ? `<span class="mu">Current</span>`
              : `<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm s" onclick="editUserM(${u.id})">Edit</button><button class="btn sm s er" onclick="delUser(${u.id})">Remove</button></div>`
          }</tr>`
      )
      .join("")}</table></div>` +

    `<div class="g card"><h3>Data Management</h3><div style="display:flex;gap:8px;flex-wrap:wrap">` +
      `<a class="btn" href="/api/admin/backup">Export Backup</a>` +
      `<button type="button" class="btn s" onclick="$('#bkFile').click()">Restore Backup</button>` +
      `<input id="bkFile" type="file" accept="application/json,.json" style="display:none" onchange="restoreBackupFile(this)">` +
      `<button type="button" class="btn s" onclick="csv('o')">Orders CSV</button>` +
      `<button type="button" class="btn s" onclick="csv('s')">Stock CSV</button>` +
      `<button type="button" class="btn s er" onclick="fresh()">Reset Data</button>` +
    `</div></div>`
  );
}

async function saveShopSettings() {
  try {
    await apiCall("/api/settings", {
      method: "PUT",
      body: JSON.stringify({
        name: v("sh_name"),
        phone: v("sh_phone"),
        addr: v("sh_addr"),
        bank_name: v("sh_bname"),
        bank_branch: v("sh_bbranch"),
        bank_acc_name: v("sh_baccname"),
        bank_acc_no: v("sh_baccno"),
        note: v("sh_note"),
        currency: v("sh_cur") || "LKR",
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

initPage(renderSettings);