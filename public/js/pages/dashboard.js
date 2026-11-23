// Mivora Studio — Operational Feed Synchronized with Real-Time Recharts Admin Summary

let dashSyncObserver = null;
let dashFallbackTimer = null;
let dashRevealed = false;

function isAdminSummaryReady() {
  const root = document.getElementById("admin-summary-root");
  if (!root || window.__mvSummaryFailed) return true;
  if (root.querySelector("[data-mv-sk='1']")) return false;
  if (root.querySelector(".sk-line, .sk-box")) return false;
  return Boolean(root.querySelector(".rc-card, .rc-error-box, .recharts-wrapper, .kpi"));
}

function revealDashboardFeed(force = false) {
  const view = document.getElementById("view");
  if (!view) return;

  if (force) {
    const stuckSk = document.querySelector("#admin-summary-root [data-mv-sk='1']");
    if (stuckSk) stuckSk.remove();
  }

  if (force || isAdminSummaryReady()) {
    dashRevealed = true;
    view.dataset.dashSync = "ready";
    if (dashSyncObserver) {
      dashSyncObserver.disconnect();
      dashSyncObserver = null;
    }
    if (dashFallbackTimer) {
      clearTimeout(dashFallbackTimer);
      dashFallbackTimer = null;
    }
    return;
  }

  view.dataset.dashSync = "wait";
}

function bindDashboardLoadSync() {
  const view = document.getElementById("view");
  const root = document.getElementById("admin-summary-root");
  if (!view) return;

  if (dashRevealed || isAdminSummaryReady()) {
    revealDashboardFeed(false);
    return;
  }

  view.dataset.dashSync = "wait";

  if (root && !dashSyncObserver) {
    dashSyncObserver = new MutationObserver(() => {
      if (isAdminSummaryReady()) revealDashboardFeed(false);
    });
    dashSyncObserver.observe(root, { childList: true, subtree: true });
  }

  if (!dashFallbackTimer) {
    // Safety fallback for offline / severely degraded signal so operational feed never stays hidden
    dashFallbackTimer = setTimeout(() => revealDashboardFeed(true), 4500);
  }
}

window.addEventListener("mivora:summary-fallback", () => revealDashboardFeed(true));

function renderDashboard() {
  const ch = {};
  S.O.filter((o) => o.st < 5).forEach((o) => (ch[o.ch] = (ch[o.ch] || 0) + ot(o)));
  const mx = Math.max(...Object.values(ch), 1);

  return (
    `<div class="grid c2e">` +
    `<div class="g card"><h3>Sales by Channel</h3>${CH.map((c) => `<div style="margin-bottom:11px"><div style="display:flex;justify-content:space-between;margin-bottom:4px;font-size:13px"><span>${c}</span><b>${fm(ch[c] || 0)}</b></div><div class="bar"><i style="width:${((ch[c] || 0) / mx) * 100}%"></i></div></div>`).join("")}</div>` +
    `<div class="g card"><h3>Low-Stock Watchlist<button type="button" class="btn sm s" onclick="stkM()">Restock</button></h3>${low().map((p) => `<div class="rw"><span>${E(p.name)}</span><span class="pill ${pst(p)[1]}">${tot(p)} left</span></div>`).join("") || "<p class='mu'>All styles comfortably stocked.</p>"}</div>` +
    `</div>` +
    `<div class="g card"><h3>Recent Orders<a class="mu" style="cursor:pointer;text-decoration:none;font-size:12px;font-weight:600" href="/orders">View all →</a></h3>${[...S.O].reverse().slice(0, 5).map((o) => `<div class="rw" style="cursor:pointer" onclick="invM('${o.id}')"><span><b class="mono-code">${o.id}</b> · ${E(o.cust)}<br><small class="mu">${E(o.ch)} · ${o.items.length} item${o.items.length === 1 ? "" : "s"}</small></span><span style="text-align:right"><b>${fm(ot(o))}</b><br><span class="pill">${ST[o.st]}</span></span></div>`).join("") || "<p class='mu'>No orders yet.</p>"}</div>`
  );
}

initPage(renderDashboard, bindDashboardLoadSync);