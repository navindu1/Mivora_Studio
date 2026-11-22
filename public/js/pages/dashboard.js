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
    `<div class="gr"><div><small class="mu">${new Date().toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" })}</small><h2>${gt}, ${E(sh().name)}</h2></div>${pk ? `<a href="/orders" class="pill wn" style="text-decoration:none">${pk} order${pk === 1 ? "" : "s"} to pack →</a>` : ""}</div>` +
    `<div class="grid k5">${kpi("Today’s Revenue", fm(td))}${adm ? kpi("Net Profit", fm(f.net), f.net < 0 ? "er" : "ok") : ""}${kpi("Orders to Pack", pk)}${kpi("COD Pending", fm(cd), "wn")}${kpi("Low Stock Alerts", low().length, low().length ? "er" : "ok")}</div>` +
    `<div class="grid c2">` +
    `<div class="g card"><h3>${adm ? "Revenue vs Net Profit" : "Sales Revenue"}<span class="tabs">${["7D", "30D", "12M"].map((t) => `<span class="${t === CT ? "on" : ""}" onclick="CT='${t}';draw()">${t.replace("D", " Days").replace("12M", "12 Months")}</span>`).join("")}</span></h3><div id="ch" style="position:relative"><svg id="sv" viewBox="0 0 600 226" style="width:100%;height:auto;display:block"></svg><div class="tip g" id="tp"></div></div><div class="ch-legend"><span><i class="ch-dot rev"></i>Revenue</span>${adm ? `<span><i class="ch-dot prof"></i>Net Profit</span>` : ""}</div></div>` +
    `<div class="g card fp-card">` +
      `<h3>Fulfillment Progress <a href="/orders" class="mu" style="font-size:12px;text-decoration:none;font-weight:600">Orders →</a></h3>` +
      `<div class="fp-center">` +
        `<div class="svg-ring">` +
          `<svg viewBox="0 0 120 120" aria-label="Fulfillment progress ${pc}%">` +
            `<defs>` +
              `<linearGradient id="fpRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">` +
                `<stop offset="0%" stop-color="var(--ac)"/>` +
                `<stop offset="100%" stop-color="var(--gold)"/>` +
              `</linearGradient>` +
            `</defs>` +
            `<circle cx="60" cy="60" r="50" fill="none" stroke="var(--sf-1)" stroke-width="9"/>` +
            `<circle class="mv-draw" cx="60" cy="60" r="50" fill="none" stroke="url(#fpRingGrad)" stroke-width="9" stroke-linecap="round" pathLength="100" transform="rotate(-90 60 60)" style="--dash-to:${Math.max(0, 100 - pc)}"/>` +
          `</svg>` +
          `<b>${pc}%</b>` +
        `</div>` +
        `<p class="mu" style="text-align:center;margin:2px 0 0;font-size:12px">${ok} of ${ta} active orders fulfilled</p>` +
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
    `<div class="g card"><h3>Sales by Channel</h3>${CH.map((c) => `<div style="margin-bottom:11px"><div style="display:flex;justify-content:space-between;margin-bottom:4px;font-size:13px"><span>${c}</span><b>${fm(ch[c] || 0)}</b></div><div class="bar"><i style="width:${((ch[c] || 0) / mx) * 100}%"></i></div></div>`).join("")}</div>` +
    `<div class="g card"><h3>Low-Stock Watchlist<button class="btn sm s" onclick="stkM()">Restock</button></h3>${low().map((p) => `<div class="rw"><span>${E(p.name)}</span><span class="pill ${pst(p)[1]}">${tot(p)} left</span></div>`).join("") || "<p class='mu'>All styles comfortably stocked.</p>"}</div>` +
    `</div>` +
    `<div class="g card"><h3>Recent Orders<a class="mu" style="cursor:pointer;text-decoration:none;font-size:12px;font-weight:600" href="/orders">View all →</a></h3>${[...S.O].reverse().slice(0, 5).map((o) => `<div class="rw" style="cursor:pointer" onclick="invM('${o.id}')"><span><b class="mono-code">${o.id}</b> · ${E(o.cust)}<br><small class="mu">${E(o.ch)} · ${o.items.length} item${o.items.length === 1 ? "" : "s"}</small></span><span style="text-align:right"><b>${fm(ot(o))}</b><br><span class="pill">${ST[o.st]}</span></span></div>`).join("") || "<p class='mu'>No orders yet.</p>"}</div>`
  );
}

function fmtCompactTick(v) {
  const abs = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}${Math.round(abs / 1e3)}k`;
  return `${sign}${Math.round(abs)}`;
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

  const maxVal = Math.max(...r, ...(adm ? p : [0]), 1000) * 1.14;
  const minVal = Math.min(0, ...(adm ? p : [0])) * 1.1;
  const range = Math.max(maxVal - minVal, 1);

  const padL = 46;
  const padR = 590;
  const plotW = padR - padL;
  const X = (i) => padL + i * (plotW / Math.max(n - 1, 1));
  const Y = (val) => 196 - ((val - minVal) / range) * 174;
  const pa = (a) => a.map((val, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(val).toFixed(1)).join("");
  const zeroY = Y(0).toFixed(1);
  const midVal = maxVal / 2;
  const midIdx = Math.floor((n - 1) / 2);

  const gridTicks = [maxVal, midVal, 0].map((val) => {
    const y = Y(val).toFixed(1);
    return (
      `<line x1="${padL}" x2="${padR}" y1="${y}" y2="${y}" stroke="var(--bd-subtle)" stroke-dasharray="${val === 0 ? "0" : "3 4"}"/>` +
      `<text x="${padL - 7}" y="${(Number(y) + 3).toFixed(1)}" fill="var(--mu)" font-size="9.5" text-anchor="end" font-family="JetBrains Mono, monospace">${fmtCompactTick(val)}</text>`
    );
  }).join("");

  $("#sv").innerHTML =
    `<defs>` +
      `<linearGradient id="gr" x1="0" y1="0" x2="0" y2="1">` +
        `<stop offset="0%" stop-color="var(--ac)" stop-opacity=".34"/>` +
        `<stop offset="100%" stop-color="var(--ac)" stop-opacity="0"/>` +
      `</linearGradient>` +
    `</defs>` +
    gridTicks +
    `<path d="${pa(r)}L${padR} ${zeroY}L${padL} ${zeroY}Z" fill="url(#gr)"/>` +
    `<path class="dl" d="${pa(r)}" fill="none" stroke="var(--ac)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    (adm ? `<path class="dl" d="${pa(p)}" fill="none" stroke="var(--gold)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` : "") +
    `<line id="hl" y1="16" y2="198" stroke="var(--gb)" stroke-width="1.2" stroke-dasharray="3 3" style="display:none"/>` +
    `<circle id="hdRev" r="4.5" fill="var(--ac)" stroke="var(--sf-3)" stroke-width="2" style="display:none"/>` +
    (adm ? `<circle id="hdProf" r="4" fill="var(--gold)" stroke="var(--sf-3)" stroke-width="2" style="display:none"/>` : "") +
    `<text x="${padL}" y="218" fill="var(--mu)" font-size="10" font-family="JetBrains Mono, monospace">${lb[0]}</text>` +
    (n > 2 ? `<text x="${X(midIdx).toFixed(1)}" y="218" fill="var(--mu)" font-size="10" text-anchor="middle" font-family="JetBrains Mono, monospace">${lb[midIdx]}</text>` : "") +
    `<text x="${padR}" y="218" fill="var(--mu)" font-size="10" text-anchor="end" font-family="JetBrains Mono, monospace">${lb[n - 1]}</text>`;

  $("#ch").onmousemove = (e) => {
    const b = $("#sv").getBoundingClientRect();
    const relX = ((e.clientX - b.left) / b.width) * 600;
    const i = Math.max(0, Math.min(n - 1, Math.round((relX - padL) / (plotW / Math.max(n - 1, 1)))));
    const t = $("#tp");
    const cx = X(i);
    const hl = $("#hl");
    const hdRev = $("#hdRev");
    const hdProf = $("#hdProf");
    hl.style.display = "";
    hl.setAttribute("x1", cx);
    hl.setAttribute("x2", cx);
    if (hdRev) {
      hdRev.style.display = "";
      hdRev.setAttribute("cx", cx);
      hdRev.setAttribute("cy", Y(r[i]));
    }
    if (hdProf) {
      hdProf.style.display = "";
      hdProf.setAttribute("cx", cx);
      hdProf.setAttribute("cy", Y(p[i]));
    }
    t.style.display = "block";
    const px = (cx / 600) * b.width;
    t.style.left = Math.max(8, Math.min(px + 12, b.width - 170)) + "px";
    t.style.top = "10px";
    t.innerHTML = `<b class="mono-code">${lb[i]}</b><br>Revenue: <b>${fm(r[i])}</b>` + (adm ? `<br>Net Profit: <b class="${p[i] < 0 ? "er" : "ok"}">${fm(p[i])}</b>` : "");
  };

  $("#ch").onmouseleave = () => {
    $("#tp").style.display = "none";
    $("#hl").style.display = "none";
    if ($("#hdRev")) $("#hdRev").style.display = "none";
    if ($("#hdProf")) $("#hdProf").style.display = "none";
  };
}

initPage(renderDashboard, chartInit);