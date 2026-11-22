import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type RangeKey = "7D" | "30D" | "12M";

interface TrendPoint {
  label: string;
  revenue: number;
  profit: number | null;
  orders: number;
}

interface StageBucket {
  stage: string;
  status: number;
  count: number;
  value: number;
}

interface CategoryBucket {
  category: string;
  units: number;
  styles: number;
  retailValue: number;
}

interface AdminSummaryPayload {
  currency: string;
  shopName: string;
  isAdmin: boolean;
  updatedAt: string;
  kpis: {
    totalActiveOrders: number;
    inProgressOrders: number;
    ordersToPack: number;
    packedOrders: number;
    dispatchedOrders: number;
    deliveredOrders: number;
    currentInventoryCount: number;
    activeStylesCount: number;
    lowStockCount: number;
    outOfStockCount: number;
    inventoryRetailValue: number;
    todayRevenue: number;
    totalRevenue: number;
    codPending: number;
    netProfit: number | null;
    profitMargin: number | null;
  };
  ordersByStage: StageBucket[];
  inventoryByCategory: CategoryBucket[];
  trends: Record<RangeKey, TrendPoint[]>;
}

interface ThemePalette {
  ac: string;
  btn: string;
  gold: string;
  ok: string;
  er: string;
  c2: string;
  tx: string;
  mu: string;
  grid: string;
  surface: string;
  isDark: boolean;
}

function readThemePalette(): ThemePalette {
  const cs = getComputedStyle(document.documentElement);
  const wp = document.documentElement.dataset.wp || "warm";
  const get = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
  return {
    ac: get("--ac", "#6A040F"),
    btn: get("--btn", "#6A040F"),
    gold: get("--gold", "#b08135"),
    ok: get("--ok", "#15693f"),
    er: get("--er", "#b3261e"),
    c2: get("--c2", "#94580b"),
    tx: get("--tx", "#2e080d"),
    mu: get("--mu", "rgba(46, 8, 13, 0.64)"),
    grid: get("--bd-subtle", "rgba(106, 4, 15, 0.09)"),
    surface: get("--sf-3", "#fffdf9"),
    isDark: wp === "dusk" || wp === "midnight",
  };
}

function formatMoney(currency: string, val: number): string {
  return `${currency} ${Math.round(val || 0).toLocaleString("en-US")}`;
}

function formatCompact(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}k`;
  return `${sign}${Math.round(abs)}`;
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function formatSyncTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "";
  }
}

interface CustomTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
    payload?: Record<string, unknown>;
  }>;
  currency: string;
  mode: "trend" | "stage" | "category";
}

function AtelierTooltip({ active, label, payload, currency, mode }: CustomTooltipProps) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload || {};

  return (
    <div className="rc-tip">
      <div className="rc-tip-hd mono-code">{label}</div>
      {mode === "trend" && (
        <div className="rc-tip-rows">
          {payload.map((entry, idx) => (
            <div className="rc-tip-row" key={idx}>
              <span className="rc-tip-lbl">
                <i className="rc-tip-dot" style={{ background: entry.color }} />
                {entry.name}
              </span>
              <b>{formatMoney(currency, Number(entry.value || 0))}</b>
            </div>
          ))}
          {typeof row.orders === "number" && (
            <div className="rc-tip-sub">
              {row.orders} active order{row.orders === 1 ? "" : "s"}
            </div>
          )}
        </div>
      )}
      {mode === "stage" && (
        <div className="rc-tip-rows">
          <div className="rc-tip-row">
            <span className="rc-tip-lbl">Orders</span>
            <b>{Number(row.count || 0)}</b>
          </div>
          <div className="rc-tip-row">
            <span className="rc-tip-lbl">Total Value</span>
            <b>{formatMoney(currency, Number(row.value || 0))}</b>
          </div>
        </div>
      )}
      {mode === "category" && (
        <div className="rc-tip-rows">
          <div className="rc-tip-row">
            <span className="rc-tip-lbl">Units in Stock</span>
            <b>{Number(row.units || 0).toLocaleString("en-US")}</b>
          </div>
          <div className="rc-tip-row">
            <span className="rc-tip-lbl">Styles</span>
            <b>{Number(row.styles || 0)}</b>
          </div>
          <div className="rc-tip-row">
            <span className="rc-tip-lbl">Retail Value</span>
            <b>{formatMoney(currency, Number(row.retailValue || 0))}</b>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminDashboardSummary() {
  const [data, setData] = useState<AdminSummaryPayload | null>(null);
  const [range, setRange] = useState<RangeKey>("7D");
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [palette, setPalette] = useState<ThemePalette>(() => readThemePalette());

  const fetchSummary = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch("/api/admin/summary", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { "x-requested-with": "XMLHttpRequest" },
      });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Unable to load live statistics");
      }
      const json: AdminSummaryPayload = await res.json();
      setData(json);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection error");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Initial fetch + 15s real-time polling + immediate refresh on studio mutations
  useEffect(() => {
    fetchSummary(false);

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchSummary(false);
      }
    }, 15_000);

    const onDataChanged = () => fetchSummary(false);
    const onVisible = () => {
      if (document.visibilityState === "visible") fetchSummary(false);
    };

    window.addEventListener("mivora:data-changed", onDataChanged);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("mivora:data-changed", onDataChanged);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fetchSummary]);

  // Sync Recharts colors instantaneously when user switches Warm / Dusk / Night
  useEffect(() => {
    const syncPalette = () => {
      requestAnimationFrame(() => setPalette(readThemePalette()));
    };
    const obs = new MutationObserver(syncPalette);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-wp"],
    });
    return () => obs.disconnect();
  }, []);

  const stageColors = useMemo(
    () => [palette.btn, palette.ac, palette.gold, "#b82332", palette.ok],
    [palette]
  );

  const categoryColors = useMemo(
    () => [palette.btn, palette.ac, palette.gold, palette.ok, "#b82332", "#7a141f"],
    [palette]
  );

  const dateHeading = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        weekday: "long",
        day: "numeric",
        month: "long",
      }),
    []
  );

  if (loading && !data) {
    return (
      <section className="rc-summary-wrap" aria-label="Loading live dashboard summary">
        <div className="grid k5">
          {[1, 2, 3, 4, 5].map((n) => (
            <div className="g card" key={n}>
              <div className="sk-line" style={{ height: 11, width: "52%", marginBottom: 12 }} />
              <div className="sk-line" style={{ height: 26, width: "74%" }} />
            </div>
          ))}
        </div>
        <div className="grid c2">
          <div className="g card">
            <div className="sk-box" style={{ height: 240 }} />
          </div>
          <div className="g card">
            <div className="sk-box" style={{ height: 240 }} />
          </div>
        </div>
      </section>
    );
  }

  if (!data) {
    return (
      <section className="g card rc-error-box">
        <div>
          <h3>Live Summary Unavailable</h3>
          <p className="mu" style={{ margin: "4px 0 0" }}>
            {error || "Could not connect to studio statistics."}
          </p>
        </div>
        <button type="button" className="btn sm" onClick={() => fetchSummary(true)}>
          Retry
        </button>
      </section>
    );
  }

  const { kpis, currency, shopName, isAdmin, ordersByStage, inventoryByCategory, trends, updatedAt } = data;
  const trendData = trends[range] || [];
  const alertTotal = kpis.lowStockCount + kpis.outOfStockCount;
  const healthyStyles = Math.max(0, kpis.activeStylesCount - alertTotal);

  return (
    <section className="rc-summary-wrap" aria-label="Real-time admin dashboard summary">
      {/* Editorial Greeting + Real-Time Sync Controls */}
      <div className="gr">
        <div>
          <small className="mu">{dateHeading}</small>
          <h2>
            {getGreeting()}, {shopName}
          </h2>
        </div>

        <div className="rc-head-acts">
          {kpis.ordersToPack > 0 && (
            <a href="/orders" className="pill wn" style={{ textDecoration: "none" }}>
              {kpis.ordersToPack} order{kpis.ordersToPack === 1 ? "" : "s"} to pack →
            </a>
          )}
          <span className="rc-sync-meta mono-code" title="Auto-refreshes every 15 seconds">
            {formatSyncTime(updatedAt)}
          </span>
          <button
            type="button"
            className={`btn sm s rc-ref-btn${refreshing ? " is-spin" : ""}`}
            onClick={() => fetchSummary(true)}
            disabled={refreshing}
            aria-label="Refresh live statistics"
          >
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <polyline points="21 3 21 9 15 9" />
            </svg>
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Real-Time KPI Row */}
      <div className="grid k5">
        <div className="g card kpi">
          <small>Total Active Orders</small>
          <div>{kpis.totalActiveOrders.toLocaleString("en-US")}</div>
          <div className="sub">
            {kpis.inProgressOrders} in progress · {kpis.deliveredOrders} delivered
          </div>
        </div>

        <div className="g card kpi">
          <small>Current Inventory</small>
          <div>{kpis.currentInventoryCount.toLocaleString("en-US")}</div>
          <div className="sub">
            {kpis.activeStylesCount} active styles ·{" "}
            <span className={alertTotal > 0 ? "er" : "ok"}>
              {alertTotal > 0 ? `${alertTotal} alert${alertTotal === 1 ? "" : "s"}` : "All healthy"}
            </span>
          </div>
        </div>

        <div className="g card kpi">
          <small>Today’s Revenue</small>
          <div>{formatMoney(currency, kpis.todayRevenue)}</div>
          <div className="sub">Total: {formatMoney(currency, kpis.totalRevenue)}</div>
        </div>

        {isAdmin && kpis.netProfit !== null && (
          <div className="g card kpi">
            <small>Net Profit</small>
            <div className={kpis.netProfit < 0 ? "er" : "ok"}>
              {formatMoney(currency, kpis.netProfit)}
            </div>
            <div className="sub">
              {kpis.profitMargin !== null ? `${kpis.profitMargin}% net margin` : "Revenue less COGS & expenses"}
            </div>
          </div>
        )}

        <div className="g card kpi">
          <small>COD Pending</small>
          <div className="wn">{formatMoney(currency, kpis.codPending)}</div>
          <div className="sub">Inventory value: {formatMoney(currency, kpis.inventoryRetailValue)}</div>
        </div>
      </div>

      {/* Row 1 Recharts: Revenue Trend (2fr) + Active Orders by Stage (1fr) */}
      <div className="grid c2">
        <div className="g card rc-card">
          <h3>
            <span>{isAdmin ? "Revenue vs Net Profit" : "Sales Revenue"}</span>
            <span className="rc-tabs" role="tablist" aria-label="Trend time range">
              {(["7D", "30D", "12M"] as RangeKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={range === key}
                  className={range === key ? "on" : ""}
                  onClick={() => setRange(key)}
                >
                  {key === "7D" ? "7 Days" : key === "30D" ? "30 Days" : "12 Months"}
                </button>
              ))}
            </span>
          </h3>

          <div className="rc-chart-box" style={{ height: 248 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 12, left: -8, bottom: 2 }}>
                <defs>
                  <linearGradient id="mvRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={palette.ac} stopOpacity={0.34} />
                    <stop offset="100%" stopColor={palette.ac} stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="mvProfGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={palette.gold} stopOpacity={0.24} />
                    <stop offset="100%" stopColor={palette.gold} stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={palette.grid} strokeDasharray="3 4" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: palette.mu, fontSize: 10.5, fontFamily: "JetBrains Mono, monospace" }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={22}
                />
                <YAxis
                  tickFormatter={formatCompact}
                  tick={{ fill: palette.mu, fontSize: 10.5, fontFamily: "JetBrains Mono, monospace" }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip
                  content={<AtelierTooltip currency={currency} mode="trend" />}
                  cursor={{ stroke: palette.grid, strokeDasharray: "3 3", strokeWidth: 1.5 }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke={palette.ac}
                  strokeWidth={2.4}
                  fill="url(#mvRevGrad)"
                  activeDot={{ r: 5, fill: palette.ac, stroke: palette.surface, strokeWidth: 2 }}
                  isAnimationActive={false}
                />
                {isAdmin && (
                  <Area
                    type="monotone"
                    dataKey="profit"
                    name="Net Profit"
                    stroke={palette.gold}
                    strokeWidth={2.1}
                    fill="url(#mvProfGrad)"
                    activeDot={{ r: 4.5, fill: palette.gold, stroke: palette.surface, strokeWidth: 2 }}
                    isAnimationActive={false}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="ch-legend">
            <span>
              <i className="ch-dot rev" />
              Revenue
            </span>
            {isAdmin && (
              <span>
                <i className="ch-dot prof" />
                Net Profit
              </span>
            )}
          </div>
        </div>

        <div className="g card rc-card">
          <h3>
            <span>Active Orders by Stage</span>
            <a href="/orders" className="mu rc-link">
              Orders →
            </a>
          </h3>

          <div className="rc-chart-box" style={{ height: 222 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ordersByStage} margin={{ top: 10, right: 6, left: -24, bottom: 2 }}>
                <CartesianGrid stroke={palette.grid} strokeDasharray="3 4" vertical={false} />
                <XAxis
                  dataKey="stage"
                  tick={{ fill: palette.mu, fontSize: 10.5 }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: palette.mu, fontSize: 10.5, fontFamily: "JetBrains Mono, monospace" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={<AtelierTooltip currency={currency} mode="stage" />}
                  cursor={{ fill: palette.grid }}
                />
                <Bar dataKey="count" name="Orders" radius={[7, 7, 0, 0]} maxBarSize={34} isAnimationActive={false}>
                  {ordersByStage.map((entry, idx) => (
                    <Cell key={entry.stage} fill={stageColors[idx % stageColors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="fp-grid">
            <div className="fp-stat">
              <small>To Pack</small>
              <b className={kpis.ordersToPack ? "wn" : ""}>{kpis.ordersToPack}</b>
            </div>
            <div className="fp-stat">
              <small>Packed</small>
              <b>{kpis.packedOrders}</b>
            </div>
            <div className="fp-stat">
              <small>Dispatched</small>
              <b>{kpis.dispatchedOrders}</b>
            </div>
            <div className="fp-stat">
              <small>Delivered</small>
              <b className="ok">{kpis.deliveredOrders}</b>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2 Recharts: Live Inventory Breakdown by Category */}
      <div className="g card rc-card">
        <h3>
          <span>Current Inventory by Category</span>
          <a href="/inventory" className="mu rc-link">
            Inventory ({kpis.currentInventoryCount.toLocaleString("en-US")} units) →
          </a>
        </h3>

        <div className="rc-inv-split">
          <div className="rc-chart-box" style={{ height: Math.max(175, Math.min(260, inventoryByCategory.length * 44 + 28)) }}>
            {inventoryByCategory.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={inventoryByCategory}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 6, bottom: 4 }}
                >
                  <CartesianGrid stroke={palette.grid} strokeDasharray="3 4" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: palette.mu, fontSize: 10.5, fontFamily: "JetBrains Mono, monospace" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    tick={{ fill: palette.tx, fontSize: 12, fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                    width={96}
                  />
                  <Tooltip
                    content={<AtelierTooltip currency={currency} mode="category" />}
                    cursor={{ fill: palette.grid }}
                  />
                  <Bar dataKey="units" name="Units" radius={[0, 7, 7, 0]} barSize={20} isAnimationActive={false}>
                    {inventoryByCategory.map((entry, idx) => (
                      <Cell key={entry.category} fill={categoryColors[idx % categoryColors.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="mu" style={{ margin: "24px 0" }}>
                No active inventory categories yet.
              </p>
            )}
          </div>

          <div className="rc-inv-ledger">
            <div className="rc-ledger-row">
              <span className="mu">Total Units in Stock</span>
              <b>{kpis.currentInventoryCount.toLocaleString("en-US")}</b>
            </div>
            <div className="rc-ledger-row">
              <span className="mu">Retail Stock Valuation</span>
              <b className="ok">{formatMoney(currency, kpis.inventoryRetailValue)}</b>
            </div>
            <div className="rc-ledger-row">
              <span className="mu">Healthy Styles</span>
              <b className="ok">{healthyStyles}</b>
            </div>
            <div className="rc-ledger-row">
              <span className="mu">Low Stock Styles</span>
              <b className={kpis.lowStockCount ? "wn" : ""}>{kpis.lowStockCount}</b>
            </div>
            <div className="rc-ledger-row">
              <span className="mu">Out of Stock Styles</span>
              <b className={kpis.outOfStockCount ? "er" : ""}>{kpis.outOfStockCount}</b>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const rootEl = document.getElementById("admin-summary-root");
if (rootEl) {
  createRoot(rootEl).render(<AdminDashboardSummary />);
}
