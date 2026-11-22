let CT = "7D";

function renderDashboard() {
  const f = fin();
  const td = S.O.filter((o) => o.date === TD && o.st < 5).reduce((s, o) => s + ot(o), 0);
  const cd = S.O.filter(cod).reduce((s, o) => s + ot(o), 0);
  const pk = S.O.filter((o) => o.st < 2).length;

  const ch = {};
  S.O.filter((o) => o.st < 5).forEach((o) => (ch[o.ch] = (ch[o.ch] || 0) + ot(o)));
  const mx = Math.max(...Object.values(ch), 1);

  const ok = S.O.filter((o) => o.st >= 2 && o.st < 5).length;
  const ta = S.O.filter((o) => o.st < 5).length;
  const pc = Math.round((ok / Math.max(ta, 1)) * 100);
  const stPending = S.O.filter((o) => o.st <= 1).length;
  const stPacked = S.O.filter((o) => o.st === 2).length;
  const stDispatched = S.O.filter((o) => o.st === 3).length;
  const stDelivered = S.O.filter((o) => o.st === 4).length;

  const h = new Date().getHours();
  const gt = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const adm = isAdmin();

  return (
    `<div class="gr"><div><small class="mu">${new Date().toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" })}</small><h2>${gt}, ${E(sh().name)}</h2></div>${pk ? `<span class="pill wn">${pk} to pack</span>` : ""}</div>` +
    `<div class="grid k5">${kpi("Today’s Revenue", fm(td))}${adm ? kpi("Net Profit", fm(f.net), f.net < 0 ? "er" : "ok") : ""}${kpi("Orders to Pack", pk)}${kpi("COD Pending", fm(cd), "wn")}${kpi("Low Stock Alerts", low().length, "er")}</div>` +
    `<div class="grid c2">` +
    `<div class="g card"><h3>${adm ? "Revenue vs Net Profit" : "Sales Revenue"}<span class="tabs">${["7D", "30D", "12M"].map((t) => `<span class="${t === CT ? "on" : ""}" onclick="CT='${t}';draw()">${t.replace("D", " Days").replace("12M", "12 Months")}</span>`).join("")}</span></h3><div id="ch" style="position:relative"><svg id="sv" viewBox="0 0 600 220" style="width:100%;height:auto"></svg><div class="tip g" id="tp"></div></div><small class="mu"><span class="ok">●</span> Revenue${adm ? ` &nbsp;<span class="wn">●</span> Net Profit` : ""}</small></div>` +
    `<div class="g card fp-card">` +
      `<h3>Fulfillment Progress <a href="/orders" class="mu" style="font-size:12px;text-decoration:none;font-weight:600">Orders →</a></h3>` +
      `<div class="fp-center">` +
        `<div class="svg-ring">` +
          `<svg viewBox="0 0 120 120" aria-label="Fulfillment progress ${pc}%">` +
            `<circle cx="60" cy="60" r="50" fill="none" stroke="var(--sf-2)" stroke-width="10"/>` +
            `<circle class="mv-draw" cx="60" cy="60" r="50" fill="none" stroke="var(--ac)" stroke-width="10" stroke-linecap="round" pathLength="100" transform="rotate(-90 60 60)" style="--dash-to:${Math.max(0, 100 - pc)}"/>` +
          `</svg>` +
          `<b>${pc}%</b>` +
        `</div>` +
        `<p class="mu" style="text-align:center;margin:2px 0 0;font-size:12.5px">${ok} / ${ta} fulfilled</p>` +
      `</div>` +
      `<div class="fp-grid">` +
        `<div class="fp-stat"><small>To Pack</small><b class="${stPending ? "wn" : ""}">${stPending}</b></div>` +
        `<div class="fp-stat"><small>Packed</small><b>${stPacked}</b></div>` +
        `<div class="fp-stat"><small>Dispatched</small><b>${stDispatched}</b></div>` +
        `<div class="fp-stat"><small>Delivered</small><b class="ok">${stDelivered}</b></div>` +
      `</div>` +
    `</div>` +
    `</div>` +
    `<div class="grid c2e">` +
    `<div class="g card"><h3>Sales by Channel</h3>${CH.map((c) => `<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between"><span>${c}</span><b>${fm(ch[c] || 0)}</b></div><div class="bar"><i style="width:${((ch[c] || 0) / mx) * 100}%"></i></div></div>`).join("")}</div>` +
    `<div class="g card"><h3>Low-Stock Watchlist<button class="btn sm s" onclick="stkM()">Restock</button></h3>${low().map((p) => `<div style="display:flex;justify-content:space-between;padding:7px 0"><span>${E(p.name)}</span><span class="pill ${pst(p)[1]}">${tot(p)} left</span></div>`).join("") || "<p class='mu'>No low-stock items.</p>"}</div>` +
    `</div>` +
    `<div class="g card"><h3>Recent Orders<a class="mu" style="cursor:pointer;text-decoration:none" href="/orders">View all →</a></h3>${[...S.O].reverse().slice(0, 5).map((o) => `<div class="rw" style="cursor:pointer" onclick="invM('${o.id}')"><span><b>${o.id}</b> · ${E(o.cust)}<br><small class="mu">${o.ch} · ${o.items.length} item(s)</small></span><span style="text-align:right"><b>${fm(ot(o))}</b><br><span class="pill">${ST[o.st]}</span></span></div>`).join("") || "<p class='mu'>No orders yet.</p>"}</div>`
  );
}

function chartInit() {
  const adm = isAdmin();
  const n = { "7D": 7, "30D": 30, "12M": 12 }[CT];
  const keys = [];
  const lb = [];

  if (CT === "12M") {
    const now = new Date();
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
      lb.push(d.toLocaleString("en", { month: "short", year: "2-digit" }));
    }
  } else {
    for (let i = 0; i < n; i++) {
      const dayStr = dd(i - n + 1);
      keys.push(dayStr);
      lb.push(dayStr.slice(5));
    }
  }

  const revMap = {};
  const cogsMap = {};
  const expMap = {};
  keys.forEach((k) => { revMap[k] = 0; cogsMap[k] = 0; expMap[k] = 0; });

  S.O.filter((o) => o.st < 5).forEach((o) => {
    const k = CT === "12M" ? String(o.date).slice(0, 7) : String(o.date).slice(0, 10);
    if (k in revMap) {
      revMap[k] += ot(o);
      cogsMap[k] += oc(o);
    }
  });

  if (adm) {
    S.X.forEach((x) => {
      const k = CT === "12M" ? String(x.d).slice(0, 7) : String(x.d).slice(0, 10);
      if (k in expMap) expMap[k] += Number(x.amt) || 0;
    });
  }

  const r = keys.map((k) => Math.round(revMap[k]));
  const p = keys.map((k) => Math.round(revMap[k] - cogsMap[k] - expMap[k]));

  const maxVal = Math.max(...r, ...(adm ? p : [0]), 1000) * 1.12;
  const minVal = Math.min(0, ...(adm ? p : [0])) * 1.1;
  const range = Math.max(maxVal - minVal, 1);

  const X = (i) => 30 + i * (560 / Math.max(n - 1, 1));
  const Y = (val) => 195 - ((val - minVal) / range) * 175;
  const pa = (a) => a.map((val, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(val).toFixed(1)).join("");
  const zeroY = Y(0).toFixed(1);

  $("#sv").innerHTML =
    `<defs><linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c0303f" stop-opacity=".45"/><stop offset="1" stop-color="#c0303f" stop-opacity="0"/></linearGradient></defs>` +
    `<line x1="30" x2="590" y1="${zeroY}" y2="${zeroY}" stroke="var(--gb)" stroke-dasharray="4 4"/>` +
    `<path d="${pa(r)}L590 ${zeroY}L30 ${zeroY}Z" fill="url(#gr)"/>` +
    `<path class="dl" d="${pa(r)}" fill="none" stroke="var(--ac)" stroke-width="2.5"/>` +
    (adm ? `<path class="dl" d="${pa(p)}" fill="none" stroke="var(--c2)" stroke-width="2.5"/>` : "") +
    `<line id="hl" y1="10" y2="200" stroke="var(--mu)" style="display:none"/>` +
    `<text x="30" y="216" fill="var(--mu)" font-size="10">${lb[0]}</text>` +
    `<text x="590" y="216" fill="var(--mu)" font-size="10" text-anchor="end">${lb[n - 1]}</text>`;

  $("#ch").onmousemove = (e) => {
    const b = $("#sv").getBoundingClientRect();
    const i = Math.max(0, Math.min(n - 1, Math.round((((e.clientX - b.left) / b.width) * 600 - 30) / (560 / Math.max(n - 1, 1)))));
    const t = $("#tp");
    $("#hl").style.display = "";
    $("#hl").setAttribute("x1", X(i));
    $("#hl").setAttribute("x2", X(i));
    t.style.display = "block";
    t.style.left = Math.min((X(i) / 600) * b.width + 10, b.width - 155) + "px";
    t.style.top = "10px";
    t.innerHTML = `<b>${lb[i]}</b><br>Revenue: ${fm(r[i])}` + (adm ? `<br>Net Profit: <span class="${p[i] < 0 ? "er" : "ok"}">${fm(p[i])}</span>` : "");
  };

  $("#ch").onmouseleave = () => {
    $("#tp").style.display = "none";
    $("#hl").style.display = "none";
  };
}

initPage(renderDashboard, chartInit);