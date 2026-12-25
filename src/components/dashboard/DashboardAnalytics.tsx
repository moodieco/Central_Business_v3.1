"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Calendar,
  RotateCcw,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  SearchableProductFilter,
  type FilterableProductOption,
} from "@/components/kit/searchable-product-filter";
import { motion } from "motion/react";
import {
  AnimatedCountUp,
  CORBEL_EASING,
  useSafeReducedMotion,
} from "@/components/motion/MotionPrimitives";
import { BentoSegmentedBar } from "@/components/widgets/BentoCharts";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import { DateInputDDMMYY } from "@/components/kit/confirm-dialog";
import { GlassSelect } from "@/components/kit/glass-select";
import { CollapsibleFilterPanel } from "@/components/kit/collapsible-filter";

type Granularity = "daily" | "weekly" | "monthly";

interface AnalyticsSeriesPoint {
  key: string;
  label: string;
  stockIn: number;
  stockOut: number;
  adjustmentNet: number;
  net: number;
}

interface TopSkuItem {
  sku: string;
  productName: string;
  stockIn: number;
  stockOut: number;
  total: number;
}

interface AnalyticsResponse {
  totals: {
    stockIn: number;
    stockOut: number;
    adjustmentNet: number;
    net: number;
    totalMovements: number;
  };
  series: AnalyticsSeriesPoint[];
  topSkus: TopSkuItem[];
  stockHealth: {
    ready: number;
    low: number;
    out: number;
    totalActiveSkus: number;
  };
  categories: string[];
  filterOptions?: FilterableProductOption[];
  outboundAnalytics?: {
    series: Array<{
      key: string;
      label: string;
      totalOutbound: number;
      byProduct: Record<string, number>;
    }>;
    products: Array<{
      key: string;
      productCode: string;
      productName: string;
      totalOutbound: number;
    }>;
  };
}

const PRODUCT_LINE_COLORS = [
  "#2563eb",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
];

function toInputDate(d: Date): string {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(d);
    const y = parts.find((p) => p.type === "year")?.value ?? "2026";
    const m = parts.find((p) => p.type === "month")?.value ?? "01";
    const day = parts.find((p) => p.type === "day")?.value ?? "01";
    return `${y}-${m}-${day}`;
  } catch {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
}

export function DashboardAnalytics() {
  const today = useMemo(() => new Date(), []);
  const defaultStart = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return toInputDate(d);
  }, []);
  const defaultEnd = useMemo(() => toInputDate(today), [today]);

  const [granularity, setGranularity] = useState<Granularity>("daily");
  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [movementType, setMovementType] = useState("ALL");
  const [category, setCategory] = useState("");
  const [selectedSkus, setSelectedSkus] = useState<string[]>([]);
  const [selectedOutboundProducts, setSelectedOutboundProducts] = useState<string[]>([]);
  const [outboundHoverIdx, setOutboundHoverIdx] = useState<number | null>(null);
  const [hoveredSkuIdx, setHoveredSkuIdx] = useState<number | null>(null);

  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const reduced = useSafeReducedMotion();
  const { formatNumber, tx } = usePreferences();

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        startDate,
        endDate,
        granularity,
        movementType,
      });
      if (category) params.set("category", category);
      if (selectedSkus.length > 0) params.set("skus", selectedSkus.join(","));

      const res = await fetch(`/api/dashboard/analytics?${params.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as AnalyticsResponse;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, granularity, movementType, category, selectedSkus]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchAnalytics();
    }, 200);
    return () => clearTimeout(t);
  }, [fetchAnalytics]);

  function applyPreset(days: number | "month") {
    const end = new Date();
    let start = new Date();
    if (days === "month") {
      start = new Date(end.getFullYear(), end.getMonth(), 1);
    } else {
      start.setDate(end.getDate() - (days - 1));
    }
    setStartDate(toInputDate(start));
    setEndDate(toInputDate(end));
  }

  function handleReset() {
    setGranularity("daily");
    setStartDate(defaultStart);
    setEndDate(defaultEnd);
    setMovementType("ALL");
    setCategory("");
    setSelectedSkus([]);
    setSelectedOutboundProducts([]);
  }

  const maxBarValue = useMemo(() => {
    if (!data || data.series.length === 0) return 10;
    let max = 0;
    for (const p of data.series) {
      if (p.stockIn > max) max = p.stockIn;
      if (p.stockOut > max) max = p.stockOut;
    }
    return Math.max(max, 1);
  }, [data]);

  const maxTopSkuTotal = useMemo(() => {
    if (!data || data.topSkus.length === 0) return 1;
    return Math.max(...data.topSkus.map((s) => s.total), 1);
  }, [data]);

  const visibleSeries = useMemo(() => {
    if (!data) return [];
    // If there are many daily buckets, keep chart readable
    if (data.series.length > 45) {
      return data.series.slice(-45);
    }
    return data.series;
  }, [data]);

  const health = data?.stockHealth ?? {
    ready: 0,
    low: 0,
    out: 0,
    totalActiveSkus: 0,
  };
  const readyPct =
    health.totalActiveSkus > 0
      ? Math.round((health.ready / health.totalActiveSkus) * 100)
      : 0;
  const lowPct =
    health.totalActiveSkus > 0
      ? Math.round((health.low / health.totalActiveSkus) * 100)
      : 0;
  const outPct =
    health.totalActiveSkus > 0
      ? Math.max(0, 100 - readyPct - lowPct)
      : 0;

  const activeFilterCount =
    (movementType !== "ALL" ? 1 : 0) +
    (category ? 1 : 0) +
    (selectedSkus.length > 0 ? 1 : 0) +
    (startDate !== defaultStart || endDate !== defaultEnd ? 1 : 0);

  return (
    <div className="space-y-5">
      {/* Collapsible Filter Toolbar */}
      <CollapsibleFilterPanel
        activeCount={activeFilterCount}
        label={tx("Filter Analitik", "Analytics Filters")}
        onClearAll={activeFilterCount > 0 ? handleReset : undefined}
        headerRight={
          <>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("cbos-open-widget-editor", { detail: { appKey: "warehouse" } })
                )
              }
              className="neu-btn inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold text-foreground"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {tx("Edit Widget", "Edit Widgets")}
            </button>
            <div className="neu-inset flex items-center gap-1 p-1 rounded-xl">
              {(
                [
                  { key: "daily", label: tx("Harian", "Daily") },
                  { key: "weekly", label: tx("Mingguan", "Weekly") },
                  { key: "monthly", label: tx("Bulanan", "Monthly") },
                ] as const
              ).map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setGranularity(g.key)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    granularity === g.key
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                {tx("Dari Tanggal", "Start Date")}
              </label>
              <DateInputDDMMYY
                value={startDate}
                onChange={(v) => setStartDate(v && v <= endDate ? v : endDate)}
                className="w-full h-10 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                {tx("Sampai Tanggal", "End Date")}
              </label>
              <DateInputDDMMYY
                value={endDate}
                onChange={(v) => setEndDate(v && v >= startDate ? v : startDate)}
                className="w-full h-10 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                {tx("Tipe Pergerakan", "Movement Type")}
              </label>
              <GlassSelect
                value={movementType}
                onChange={setMovementType}
                ariaLabel={tx("Tipe Pergerakan", "Movement Type")}
                className="h-10 text-xs"
                options={[
                  { value: "ALL", label: tx("Semua Tipe", "All Types") },
                  { value: "IN", label: tx("Barang Masuk (IN)", "Stock In (IN)") },
                  { value: "OUT", label: tx("Barang Keluar (OUT)", "Stock Out (OUT)") },
                  { value: "ADJUSTMENT", label: tx("Penyesuaian", "Adjustment") },
                  { value: "FINISHING_IN", label: "Finishing In" },
                  { value: "FINISHING_OUT", label: "Finishing Out" },
                ]}
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                {tx("Kategori Produk", "Product Category")}
              </label>
              <GlassSelect
                value={category}
                onChange={setCategory}
                ariaLabel={tx("Kategori Produk", "Product Category")}
                className="h-10 text-xs"
                options={[
                  { value: "", label: tx("Semua Kategori", "All Categories") },
                  ...(data?.categories ?? []).map((cat) => ({
                    value: cat,
                    label: cat,
                  })),
                ]}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                {tx("Filter SKU / Produk (Multi-select)", "SKU / Product Filter (Multi-select)")}
              </label>
              <SearchableProductFilter
                options={data?.filterOptions ?? []}
                selected={selectedSkus}
                onChange={setSelectedSkus}
                placeholder={tx("Ketik nama produk, kode, atau SKU...", "Type product name, code, or SKU...")}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground mr-1">
                <Calendar className="h-3 w-3" />
                {tx("Preset:", "Presets:")}
              </span>
              {[
                { label: tx("7 Hari", "7 Days"), val: 7 as const },
                { label: tx("30 Hari", "30 Days"), val: 30 as const },
                { label: tx("90 Hari", "90 Days"), val: 90 as const },
                { label: tx("Bulan Ini", "This Month"), val: "month" as const },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p.val)}
                  className="neu-btn px-2.5 py-1 rounded-lg text-[11px] font-medium text-foreground"
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="neu-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {tx("Reset", "Reset")}
            </button>
          </div>
        </div>
      </CollapsibleFilterPanel>

      {/* Period Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-card rounded-[20px] border border-border/80 shadow-surface p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-medium">{tx("Barang Masuk (Periode)", "Stock In (Period)")}</span>
            <span className="h-8 w-8 rounded-xl bg-bento-mint text-emerald-900 dark:text-emerald-200 flex items-center justify-center">
              <ArrowDownLeft className="h-4 w-4" />
            </span>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-success tabular-nums tracking-tight">
            +<AnimatedCountUp value={data?.totals.stockIn ?? 0} formatter={formatNumber} />{" "}
            <span className="text-xs font-medium text-muted-foreground">pcs</span>
          </p>
        </div>

        <div className="bg-card rounded-[20px] border border-border/80 shadow-surface p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-medium">{tx("Stock Out (Periode)", "Stock Out (Period)")}</span>
            <span className="h-8 w-8 rounded-xl bg-bento-yellow text-zinc-900 dark:text-amber-200 flex items-center justify-center">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-foreground tabular-nums tracking-tight">
            -<AnimatedCountUp value={data?.totals.stockOut ?? 0} formatter={formatNumber} />{" "}
            <span className="text-xs font-medium text-muted-foreground">pcs</span>
          </p>
        </div>

        <div className="bg-card rounded-[20px] border border-border/80 shadow-surface p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-medium">{tx("Arus Bersih", "Net Flow")}</span>
            <span className="h-8 w-8 rounded-xl bg-bento-blue text-sky-900 dark:text-sky-200 flex items-center justify-center">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-foreground tabular-nums tracking-tight">
            {(data?.totals.net ?? 0) >= 0 ? "+" : ""}
            <AnimatedCountUp value={data?.totals.net ?? 0} formatter={formatNumber} />{" "}
            <span className="text-xs font-medium text-muted-foreground">pcs</span>
          </p>
        </div>

        <div className="bg-card rounded-[20px] border border-border/80 shadow-surface p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-medium">{tx("Total Transaksi", "Total Transactions")}</span>
            <span className="h-8 w-8 rounded-xl bg-muted text-muted-foreground flex items-center justify-center">
              <Activity className="h-4 w-4" />
            </span>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-foreground tabular-nums tracking-tight">
            <AnimatedCountUp value={data?.totals.totalMovements ?? 0} formatter={formatNumber} />
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Main Bar Chart: Stock In vs Stock Out */}
        <div className="lg:col-span-2 bg-card rounded-[20px] border border-border/80 shadow-surface p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">
                {tx(
                  `Grafik Pergerakan Stok (${granularity === "daily" ? "Harian" : granularity === "weekly" ? "Mingguan" : "Bulanan"})`,
                  `Stock Movement Chart (${granularity === "daily" ? "Daily" : granularity === "weekly" ? "Weekly" : "Monthly"})`
                )}
              </h3>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span className="h-2.5 w-2.5 rounded-full bg-success" />
                Stock In
              </span>
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span className="h-2.5 w-2.5 rounded-full bg-warning" />
                Stock Out
              </span>
            </div>
          </div>

          {loading ? (
            <div className="h-64 flex items-center justify-center text-xs text-muted-foreground">
              {tx("Memuat grafik...", "Loading chart...")}
            </div>
          ) : visibleSeries.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-muted-foreground">
              {tx("Tidak ada data pergerakan pada periode ini.", "No movement data in this period.")}
            </div>
          ) : (
            <div className="relative h-64 flex flex-col justify-end">
              {/* Hover Tooltip */}
              {hoveredIdx !== null && visibleSeries[hoveredIdx] && (
                <div className="mb-2 flex items-center justify-between rounded-xl bg-popover/95 backdrop-blur border border-border/80 text-popover-foreground px-3.5 py-2 text-xs shadow-surface-raised">
                  <span className="font-semibold">
                    {visibleSeries[hoveredIdx].label}
                  </span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-success font-medium">
                      In: +{formatNumber(visibleSeries[hoveredIdx].stockIn)}
                    </span>
                    <span className="text-warning font-medium">
                      Out: -{formatNumber(visibleSeries[hoveredIdx].stockOut)}
                    </span>
                    <span className="text-muted-foreground">
                      Net:{" "}
                      <strong className="text-foreground">
                        {visibleSeries[hoveredIdx].net >= 0
                          ? `+${formatNumber(visibleSeries[hoveredIdx].net)}`
                          : formatNumber(visibleSeries[hoveredIdx].net)}
                      </strong>
                    </span>
                  </div>
                </div>
              )}

              {/* Bars with dashed gridlines & travelling lens */}
              <div className="relative flex-1 flex items-end gap-1.5 border-b border-border/70 pb-1 overflow-x-auto">
                <div className="pointer-events-none absolute inset-x-0 top-2 bottom-1 flex flex-col justify-between">
                  <div className="border-t border-dashed border-border/50 w-full" />
                  <div className="border-t border-dashed border-border/40 w-full" />
                  <div className="border-t border-dashed border-border/30 w-full" />
                </div>
                {visibleSeries.map((point, idx) => {
                  const inH = Math.round((point.stockIn / maxBarValue) * 100);
                  const outH = Math.round((point.stockOut / maxBarValue) * 100);
                  const isHovered = hoveredIdx === idx;
                  return (
                    <div
                      key={point.key}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="relative flex-1 min-w-[14px] h-full flex flex-col justify-end items-center group cursor-pointer"
                    >
                      {isHovered && (
                        <motion.div
                          layoutId="wh-analytics-lens"
                          transition={{
                            duration: reduced ? 0 : 0.16,
                            ease: CORBEL_EASING.EXPO,
                          }}
                          className="pointer-events-none absolute inset-x-0 inset-y-0 rounded-lg bg-accent/55"
                        />
                      )}
                      <div className="relative z-10 w-full flex items-end justify-center gap-0.5 h-44">
                        <motion.div
                          initial={reduced ? false : { height: 0 }}
                          animate={{
                            height: `${point.stockIn > 0 ? Math.max(inH, 4) : 0}%`,
                          }}
                          transition={{
                            duration: reduced ? 0 : 0.36,
                            ease: CORBEL_EASING.EXPO,
                          }}
                          className="w-1/2 max-w-[14px] bg-success/85 group-hover:bg-success rounded-t-md"
                        />
                        <motion.div
                          initial={reduced ? false : { height: 0 }}
                          animate={{
                            height: `${point.stockOut > 0 ? Math.max(outH, 4) : 0}%`,
                          }}
                          transition={{
                            duration: reduced ? 0 : 0.36,
                            ease: CORBEL_EASING.EXPO,
                          }}
                          className="w-1/2 max-w-[14px] bg-warning/85 group-hover:bg-warning rounded-t-md"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* X-axis labels (sampled so they don't overlap) */}
              <div className="flex items-center justify-between pt-2 text-[10px] text-muted-foreground tabular-nums">
                <span>{visibleSeries[0]?.label}</span>
                {visibleSeries.length > 2 && (
                  <span>
                    {visibleSeries[Math.floor(visibleSeries.length / 2)]?.label}
                  </span>
                )}
                <span>{visibleSeries[visibleSeries.length - 1]?.label}</span>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Top SKUs & Stock Health */}
        <div className="space-y-5">
          {/* Stock Health Composition */}
          <div className="bg-card rounded-[20px] border border-border/80 shadow-surface p-5 space-y-3">
            <h3 className="text-sm font-semibold text-foreground">
              {tx(
                `Komposisi Status Stok (${health.totalActiveSkus} SKU)`,
                `Stock Status Mix (${health.totalActiveSkus} SKUs)`
              )}
            </h3>
            <BentoSegmentedBar
              segments={[
                { label: tx("Ready", "Ready"), value: health.ready, colorClass: "bg-success" },
                { label: tx("Low", "Low"), value: health.low, colorClass: "bg-warning" },
                { label: tx("Habis", "Out"), value: health.out, colorClass: "bg-destructive" },
              ]}
            />
          </div>

          {/* Top Active SKUs */}
          <div className="bg-card rounded-[20px] border border-border/80 shadow-surface p-5 space-y-3">
            <h3 className="text-sm font-semibold text-foreground">
              {tx("Top SKU Paling Aktif", "Top Active SKUs")}
            </h3>
            {!data || data.topSkus.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                {tx("Belum ada pergerakan SKU pada filter ini.", "No SKU movement for this filter.")}
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.topSkus.map((item, sIdx) => {
                  const pct = Math.round((item.total / maxTopSkuTotal) * 100);
                  const isHovered = hoveredSkuIdx === sIdx;
                  return (
                    <div
                      key={item.sku}
                      onMouseEnter={() => setHoveredSkuIdx(sIdx)}
                      onMouseLeave={() => setHoveredSkuIdx(null)}
                      className="space-y-1 relative cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {item.sku}
                        </span>
                        <span className="text-[11px] text-slate-500 shrink-0 ml-2 tabular-nums">
                          <span className="text-emerald-600">+{item.stockIn}</span>
                          {" / "}
                          <span className="text-amber-600">-{item.stockOut}</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          style={{ width: `${Math.max(pct, 6)}%` }}
                          className="h-full rounded-full bg-primary transition-all"
                        />
                      </div>
                      {isHovered && (
                        <div className="absolute right-0 -top-8 z-20 rounded-md bg-popover border border-border shadow-md px-2.5 py-1 text-[11px] text-popover-foreground whitespace-nowrap tabular-nums">
                          <strong>{item.productName}</strong> ({item.sku}) · In: {item.stockIn} · Out: {item.stockOut} units
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Warehouse Outbound Volume Analytics: Total vs Individual Products */}
      {(() => {
        const obSeries = (data?.outboundAnalytics?.series ?? []).slice(-45);
        const obProducts = data?.outboundAnalytics?.products ?? [];
        const activeKeys =
          selectedOutboundProducts.length > 0
            ? selectedOutboundProducts
            : obProducts.slice(0, 3).map((p) => p.key);
        const activeProductList = obProducts.filter((p) =>
          activeKeys.includes(p.key)
        );
        const maxOb = Math.max(
          1,
          ...obSeries.map((pt) => pt.totalOutbound)
        );
        const W = 720;
        const H = 200;
        const padX = 16;
        const padY = 16;
        const innerW = W - padX * 2;
        const innerH = H - padY * 2;

        const pointX = (i: number) =>
          obSeries.length <= 1
            ? padX + innerW / 2
            : padX + (i / (obSeries.length - 1)) * innerW;
        const pointY = (val: number) =>
          padY + innerH - (val / maxOb) * innerH;

        const totalLinePoints = obSeries
          .map((pt, i) => `${pointX(i)},${pointY(pt.totalOutbound)}`)
          .join(" ");
        const areaPoints =
          obSeries.length > 0
            ? `${pointX(0)},${padY + innerH} ${totalLinePoints} ${pointX(obSeries.length - 1)},${padY + innerH}`
            : "";

        return (
          <div className="bg-card rounded-[20px] border border-border/80 shadow-surface p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  {tx(
                    "Analitik Volume Outbound Gudang (Total vs Produk)",
                    "Warehouse Outbound Volume Analytics (Total vs Products)"
                  )}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {tx(
                    "Bandingkan total volume outbound gudang (area latar) dengan tren masing-masing produk (pcs/units).",
                    "Compare total warehouse outbound volume (background area) with individual product trends (pcs/units)."
                  )}
                </p>
              </div>
              <div className="w-full lg:w-80">
                <SearchableProductFilter
                  options={obProducts.map((p) => ({
                    value: p.key,
                    label: p.productName,
                    sublabel: `${p.productCode} · Outbound: ${p.totalOutbound.toLocaleString("id-ID")} units`,
                    keywords: `${p.productName} ${p.productCode}`,
                  }))}
                  selected={selectedOutboundProducts}
                  onChange={setSelectedOutboundProducts}
                  placeholder={tx("Pilih produk untuk dibandingkan...", "Select products to compare...")}
                />
              </div>
            </div>

            {obSeries.length === 0 ? (
              <p className="text-xs text-muted-foreground py-8 text-center">
                {tx("Belum ada data outbound pada periode ini.", "No outbound data in this period.")}
              </p>
            ) : (
              <>
                {/* Interactive Hover Tooltip Bar */}
                {outboundHoverIdx !== null && obSeries[outboundHoverIdx] && (
                  <div className="rounded-lg bg-slate-900 dark:bg-slate-800 text-white px-3.5 py-2 text-xs flex flex-wrap items-center justify-between gap-2 tabular-nums">
                    <span className="font-semibold">
                      {tx("Tanggal:", "Date:")} {obSeries[outboundHoverIdx].label}
                    </span>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-sky-300 font-medium">
                        Total Outbound: {obSeries[outboundHoverIdx].totalOutbound.toLocaleString("id-ID")} units
                      </span>
                      {activeProductList.map((prod, pIdx) => (
                        <span
                          key={prod.key}
                          className="inline-flex items-center gap-1"
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor:
                                PRODUCT_LINE_COLORS[pIdx % PRODUCT_LINE_COLORS.length],
                            }}
                          />
                          {prod.productName}:{" "}
                          {(
                            obSeries[outboundHoverIdx].byProduct[prod.key] ?? 0
                          ).toLocaleString("id-ID")}{" "}
                          units
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="relative w-full overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${W} ${H}`}
                    className="w-full h-52 min-w-[480px]"
                    onMouseLeave={() => setOutboundHoverIdx(null)}
                  >
                    {/* Total Outbound Reference Area */}
                    {areaPoints && (
                      <polygon
                        points={areaPoints}
                        fill="currentColor"
                        className="text-slate-200/70 dark:text-slate-700/40"
                      />
                    )}
                    {totalLinePoints && (
                      <polyline
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeDasharray="4 3"
                        className="text-slate-400 dark:text-slate-500"
                        points={totalLinePoints}
                      />
                    )}

                    {/* Individual Product Lines */}
                    {activeProductList.map((prod, pIdx) => {
                      const color =
                        PRODUCT_LINE_COLORS[pIdx % PRODUCT_LINE_COLORS.length];
                      const pts = obSeries
                        .map(
                          (pt, i) =>
                            `${pointX(i)},${pointY(pt.byProduct[prod.key] ?? 0)}`
                        )
                        .join(" ");
                      return (
                        <g key={prod.key}>
                          <polyline
                            fill="none"
                            stroke={color}
                            strokeWidth={2.25}
                            points={pts}
                          />
                          {obSeries.map((pt, i) => (
                            <circle
                              key={`${prod.key}-${pt.key}`}
                              cx={pointX(i)}
                              cy={pointY(pt.byProduct[prod.key] ?? 0)}
                              r={outboundHoverIdx === i ? 4.5 : 2.5}
                              fill={color}
                            />
                          ))}
                        </g>
                      );
                    })}

                    {/* Hover Hit Columns */}
                    {obSeries.map((pt, i) => {
                      const colW = Math.max(innerW / Math.max(obSeries.length, 1), 10);
                      return (
                        <rect
                          key={`hit-${pt.key}`}
                          x={pointX(i) - colW / 2}
                          y={0}
                          width={colW}
                          height={H}
                          fill="transparent"
                          className="cursor-pointer"
                          onMouseEnter={() => setOutboundHoverIdx(i)}
                        />
                      );
                    })}
                  </svg>
                </div>

                {/* Legend & Breakdown */}
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-muted text-foreground font-medium tabular-nums">
                    <span className="h-2.5 w-2.5 rounded-sm bg-slate-400" />
                    Total Outbound:{" "}
                    {obSeries
                      .reduce((s, p) => s + p.totalOutbound, 0)
                      .toLocaleString("id-ID")}{" "}
                    units
                  </span>
                  {activeProductList.map((prod, pIdx) => (
                    <span
                      key={prod.key}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-card text-foreground tabular-nums"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor:
                            PRODUCT_LINE_COLORS[pIdx % PRODUCT_LINE_COLORS.length],
                        }}
                      />
                      {prod.productName}:{" "}
                      <strong>{prod.totalOutbound.toLocaleString("id-ID")}</strong>{" "}
                      units
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        );
      })()}
    </div>
  );
}
