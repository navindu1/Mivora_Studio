function renderAnalytics() {
  const adm = isAdmin();
  const u = {};
  const sz = {};
  const co = {};
  const rc = {};

  S.O.forEach((o) => {
    if (CH.includes(o.ch)) {
      rc[o.ch] = rc[o.ch] || [0, 0];
      rc[o.ch][0]++;
      if (o.st === 5) rc[o.ch][1]++;
    }
    if (o.st >= 5) return;
    o.items.forEach((i) => {
      const n = i.name || pr(i.p).name;
      u[n] = (u[n] || 0) + i.q;
      sz[i.s] = (sz[i.s] || 0) + i.q;
      co[i.c] = (co[i.c] || 0) + i.q;
    });
  });

  const bars = (m, sfx = "") => {
    const e = Object.entries(m).sort((a, b) => b[1] - a[1]);
    const mx = e[0] ? e[0][1] : 1;
    return (
      e
        .map(
          ([k, val]) =>
            `<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;margin-bottom:4px"><span>${E(k)}</span><b>${val}${sfx}</b></div><div class="bar"><i style="width:${(val / mx) * 100}%"></i></div></div>`
        )
        .join("") || "<p class='mu'>No data yet.</p>"
    );
  };

  const rr = {};
  Object.entries(rc).forEach(([k, val]) => (rr[k] = Math.round((val[1] / val[0]) * 100)));

  return (
    `<div class="grid c2e">` +
      `<div class="g card"><h3>Top-selling products</h3>${bars(u)}</div>` +
      `<div class="g card"><h3>Best-selling sizes</h3>${bars(sz)}</div>` +
      `<div class="g card mv-reveal"><h3>Best-selling colors</h3>${bars(co)}</div>` +
      `<div class="g card mv-reveal"><h3>Return rate by channel</h3>${bars(rr, "%")}</div>` +
    `</div>` +
    `<div class="g card mv-reveal"><h3>Export to CSV</h3><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" onclick="csv('o')">Orders CSV</button><button type="button" class="btn s" onclick="csv('s')">Stock CSV</button>${adm ? `<button type="button" class="btn s" onclick="csv('f')">Finance CSV</button>` : ""}</div></div>`
  );
}

initPage(renderAnalytics);