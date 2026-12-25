"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  GripVertical,
  LayoutGrid,
  Plus,
  RotateCcw,
  Scaling,
  Search,
  Settings2,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  KPI_SIZE_PRESETS,
  packLayout,
  resolveWidgetSizePreset,
  type WidgetConfig,
  type WidgetDefinition,
  type WidgetInstance,
  type WidgetSizePreset,
} from "@/lib/widgets/types";
import type { AppKey } from "@/types/domain";
import { WidgetSizeSelectorModal } from "./WidgetSizeSelector";
import { usePreferences } from "@/components/providers/PreferencesProvider";

interface DashboardWidgetBuilderProps {
  appKey: AppKey;
  title?: string;
  definitions: WidgetDefinition[];
  defaultLayout: WidgetInstance[];
  initialLayout?: WidgetInstance[] | null;
  categories?: string[];
  warehouses?: Array<{ id: string; name: string }>;
  statuses?: string[];
  renderWidget: (instance: WidgetInstance, def: WidgetDefinition) => React.ReactNode;
}

const STORAGE_PREFIX = "cbos-widget-layout-v1-";

export function DashboardWidgetBuilder({
  appKey,
  title = "Dashboard Overview",
  definitions,
  defaultLayout,
  initialLayout,
  categories = [],
  warehouses = [],
  statuses = [],
  renderWidget,
}: DashboardWidgetBuilderProps) {
  const { t, tx } = usePreferences();
  const defMap = useMemo(
    () => new Map(definitions.map((d) => [d.id, d])),
    [definitions]
  );

  const [savedLayout, setSavedLayout] = useState<WidgetInstance[]>(() =>
    packLayout(
      initialLayout && initialLayout.length > 0 ? initialLayout : defaultLayout
    )
  );
  const [draftLayout, setDraftLayout] = useState<WidgetInstance[]>(savedLayout);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [showLibrary, setShowLibrary] = useState(false);
  const [sizeTarget, setSizeTarget] = useState<WidgetInstance | null>(null);
  const [configTarget, setConfigTarget] = useState<WidgetInstance | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [libraryFilter, setLibraryFilter] = useState("ALL");
  const [librarySearch, setLibrarySearch] = useState("");

  // Load localStorage fallback if no server layout was provided
  useEffect(() => {
    if (initialLayout && initialLayout.length > 0) return;
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}${appKey}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const packed = packLayout(parsed);
          setSavedLayout(packed);
          setDraftLayout(packed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [appKey, initialLayout]);

  useEffect(() => {
    function handleExternalEdit(ev: Event) {
      const custom = ev as CustomEvent<{ appKey?: string }>;
      if (!custom.detail?.appKey || custom.detail.appKey === appKey) {
        setDraftLayout(savedLayout);
        setEditing(true);
        setStatusMessage(null);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
    window.addEventListener("cbos-open-widget-editor", handleExternalEdit);
    return () => window.removeEventListener("cbos-open-widget-editor", handleExternalEdit);
  }, [appKey, savedLayout]);

  useEffect(() => {
    if (!statusMessage) return;
    const t = setTimeout(() => setStatusMessage(null), 3500);
    return () => clearTimeout(t);
  }, [statusMessage]);

  const activeLayout = editing ? draftLayout : savedLayout;

  function startEdit() {
    setDraftLayout(savedLayout);
    setEditing(true);
    setStatusMessage(null);
  }

  function cancelEdit() {
    setDraftLayout(savedLayout);
    setEditing(false);
    setShowLibrary(false);
    setSizeTarget(null);
    setConfigTarget(null);
    setDraggedId(null);
    setDragOverId(null);
  }

  function resetDefault() {
    setDraftLayout(packLayout(defaultLayout));
    setStatusMessage({
      type: "success",
      text: tx(
        "Layout dikembalikan ke pengaturan default. Tekan Save untuk menyimpan.",
        "Layout reset to defaults. Click Save to apply."
      ),
    });
  }

  async function saveEdit() {
    setSaving(true);
    const packed = packLayout(draftLayout);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${appKey}`, JSON.stringify(packed));
    } catch {
      // ignore
    }
    try {
      const res = await fetch("/api/widgets/layout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ app_key: appKey, layout: packed }),
      });
      if (!res.ok) {
        setStatusMessage({
          type: "error",
          text: tx(
            "Layout tersimpan lokal, namun gagal sinkron ke server.",
            "Layout saved locally, failed to sync to server."
          ),
        });
      } else {
        setStatusMessage({
          type: "success",
          text: tx("Layout dashboard berhasil disimpan.", "Dashboard layout saved."),
        });
      }
    } catch {
      setStatusMessage({
        type: "error",
        text: tx("Layout tersimpan lokal (offline).", "Layout saved locally (offline)."),
      });
    }
    setSavedLayout(packed);
    setDraftLayout(packed);
    setSaving(false);
    setEditing(false);
    setShowLibrary(false);
    setSizeTarget(null);
    setConfigTarget(null);
  }

  function addWidget(def: WidgetDefinition, preset?: WidgetSizePreset) {
    const presets =
      def.sizePresets && def.sizePresets.length > 0 ? def.sizePresets : KPI_SIZE_PRESETS;
    const chosenPreset =
      preset ??
      presets.find((p) => p.id === def.defaultPreset) ??
      presets[0];

    const newItem: WidgetInstance = {
      instanceId: `${def.id}-${Date.now().toString(36)}`,
      widgetId: def.id,
      x: 0,
      y: 99,
      w: chosenPreset ? chosenPreset.w : def.defaultW,
      h: chosenPreset ? chosenPreset.h : def.defaultH,
      sizePreset: chosenPreset?.id ?? def.defaultPreset,
      config: def.defaultConfig ? { ...def.defaultConfig } : {},
    };
    setDraftLayout((prev) => packLayout([...prev, newItem]));
    setShowLibrary(false);
  }

  function removeWidget(instanceId: string) {
    setDraftLayout((prev) =>
      packLayout(prev.filter((item) => item.instanceId !== instanceId))
    );
  }

  function applySizePreset(instanceId: string, preset: WidgetSizePreset) {
    setDraftLayout((prev) =>
      packLayout(
        prev.map((item) =>
          item.instanceId === instanceId
            ? { ...item, w: preset.w, h: preset.h, sizePreset: preset.id }
            : item
        )
      )
    );
    setSizeTarget(null);
  }

  function swapWidgets(sourceId: string, targetId: string) {
    if (sourceId === targetId) return;
    setDraftLayout((prev) => {
      const idxA = prev.findIndex((i) => i.instanceId === sourceId);
      const idxB = prev.findIndex((i) => i.instanceId === targetId);
      if (idxA === -1 || idxB === -1) return prev;
      const next = [...prev];
      const a = next[idxA];
      const b = next[idxB];
      next[idxA] = { ...b, x: a.x, y: a.y };
      next[idxB] = { ...a, x: b.x, y: b.y };
      return packLayout(next);
    });
  }

  function updateWidgetConfig(instanceId: string, config: WidgetConfig) {
    setDraftLayout((prev) =>
      prev.map((item) =>
        item.instanceId === instanceId ? { ...item, config } : item
      )
    );
    setConfigTarget(null);
  }

  const libraryCategories = useMemo(() => {
    const set = new Set(definitions.map((d) => d.category));
    return ["ALL", ...Array.from(set)];
  }, [definitions]);

  const filteredDefinitions = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    return definitions.filter((d) => {
      if (libraryFilter !== "ALL" && d.category !== libraryFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      );
    });
  }, [definitions, libraryFilter, librarySearch]);

  return (
    <div className="space-y-4">
      {/* Glass-Neumorphism Toolbar */}
      <div className="glass-enter flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="neu-inset h-9 w-9 rounded-xl text-primary flex items-center justify-center">
            <LayoutGrid className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-foreground leading-tight">
              {title}
            </h2>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {tx(`${activeLayout.length} widget aktif`, `${activeLayout.length} active widgets`)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!editing ? (
            <button
              type="button"
              onClick={startEdit}
              className="neu-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-foreground"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {t("widgets.editWidgets")}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setShowLibrary(true)}
                className="neu-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                {t("widgets.addWidget")}
              </button>
              <button
                type="button"
                onClick={resetDefault}
                className="neu-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t("widgets.resetDefault")}
              </button>
              <button
                type="button"
                onClick={cancelEdit}
                className="neu-btn px-3 py-2 rounded-xl text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                {t("widgets.cancelEdit")}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={saveEdit}
                className="neu-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-success text-success-foreground text-xs font-semibold disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                {saving ? t("widgets.savingLayout") : t("widgets.saveLayout")}
              </button>
            </>
          )}
        </div>
      </div>

      {statusMessage && (
        <div
          className={cn(
            "rounded-2xl px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-2 border",
            statusMessage.type === "success"
              ? "bg-success/10 text-success border-success/20"
              : "bg-destructive/10 text-destructive border-destructive/20"
          )}
        >
          <span>{statusMessage.text}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 16-Column Responsive Bento Grid */}
      <div className="cbos-widget-grid">
        {activeLayout.map((instance, idx) => {
          const def = defMap.get(instance.widgetId);
          if (!def) return null;
          const tabletSpan = Math.min(8, Math.max(4, instance.w >= 6 ? 8 : instance.w <= 2 ? 4 : instance.w));
          const presetId = resolveWidgetSizePreset(def, instance);
          const presets =
            def.sizePresets && def.sizePresets.length > 0 ? def.sizePresets : KPI_SIZE_PRESETS;
          const activePresetLabel =
            presets.find((p) => p.id === presetId)?.label ?? "Medium";

          return (
            <div
              key={instance.instanceId}
              draggable={editing}
              onDragStart={() => setDraggedId(instance.instanceId)}
              onDragOver={(e) => {
                if (editing) {
                  e.preventDefault();
                  if (dragOverId !== instance.instanceId) {
                    setDragOverId(instance.instanceId);
                  }
                }
              }}
              onDragLeave={() => {
                if (dragOverId === instance.instanceId) setDragOverId(null);
              }}
              onDrop={() => {
                if (editing && draggedId) {
                  swapWidgets(draggedId, instance.instanceId);
                  setDraggedId(null);
                  setDragOverId(null);
                }
              }}
              onDragEnd={() => {
                setDraggedId(null);
                setDragOverId(null);
              }}
              style={
                {
                  "--wx": instance.x + 1,
                  "--wy": instance.y + 1,
                  "--ww": instance.w,
                  "--wh": instance.h,
                  "--ww-tablet": tabletSpan,
                  animationDelay: `${Math.min(idx * 45, 280)}ms`,
                } as React.CSSProperties
              }
              className={cn(
                "cbos-widget-item glass-card glass-enter relative rounded-[24px] text-card-foreground overflow-hidden flex flex-col",
                editing
                  ? "border-dashed border-primary/60 ring-1 ring-primary/20 cursor-grab active:cursor-grabbing"
                  : "glass-card-interactive",
                draggedId === instance.instanceId && "opacity-45 scale-[0.98]",
                dragOverId === instance.instanceId &&
                  draggedId !== instance.instanceId &&
                  "ring-2 ring-primary bg-accent/25"
              )}
            >
              {editing && (
                <div className="flex items-center justify-between gap-1.5 px-3.5 py-2 bg-white/30 dark:bg-white/[0.04] border-b border-white/40 dark:border-white/[0.08] text-[11px] shrink-0">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-foreground truncate">
                    <GripVertical className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="truncate">{def.title}</span>
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title={tx("Ubah ukuran widget", "Resize widget")}
                      onClick={() => setSizeTarget(instance)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-card border border-border/70 text-[10px] font-semibold text-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                    >
                      <Scaling className="h-3 w-3" />
                      <span>{activePresetLabel}</span>
                    </button>
                    {def.configFields && def.configFields.length > 0 && (
                      <button
                        type="button"
                        title={tx("Konfigurasi widget", "Configure widget")}
                        onClick={() => setConfigTarget(instance)}
                        className="p-1.5 rounded-lg hover:bg-card text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      title={tx("Hapus widget", "Remove widget")}
                      onClick={() => removeWidget(instance.instanceId)}
                      className="p-1.5 rounded-lg hover:bg-destructive/15 text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <div className="flex-1 min-h-0 p-4 sm:p-5 flex flex-col justify-between overflow-auto">
                {renderWidget(
                  { ...instance, sizePreset: presetId },
                  def
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty State */}
      {activeLayout.length === 0 && (
        <div className="glass-card glass-enter rounded-[24px] border-dashed p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-foreground">
            {tx("Belum ada widget pada dashboard ini", "No widgets on this dashboard yet")}
          </p>
          <p className="text-xs text-muted-foreground">
            {tx(
              "Klik Edit Widgets lalu Add Widget untuk menambahkan komponen operasional.",
              "Click Edit Widgets then Add Widget to add operational blocks."
            )}
          </p>
        </div>
      )}

      {/* Widget Library Modal */}
      {showLibrary && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 dark:bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-modal glass-pop-in text-card-foreground rounded-[26px] w-full max-w-3xl max-h-[86vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/45 dark:border-white/10">
              <div>
                <h3 className="text-base font-bold text-foreground">
                  {tx("Pustaka Widget", "Widget Library")}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {tx(
                    "Pilih widget berbasis data nyata dan tentukan ukuran tampilannya",
                    "Pick live-data widgets and choose their display size"
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLibrary(false)}
                className="neu-btn h-8 w-8 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-6 py-3 border-b border-border/60 space-y-2.5">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={librarySearch}
                  onChange={(e) => setLibrarySearch(e.target.value)}
                  placeholder={tx(
                    "Cari widget berdasarkan nama atau kategori...",
                    "Search widgets by name or category..."
                  )}
                  className="w-full rounded-xl border border-input bg-background pl-9 pr-3 py-2 text-xs outline-none focus:ring-2 focus:ring-ring/30"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {libraryCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setLibraryFilter(cat)}
                    className={cn(
                      "px-3 py-1 rounded-full text-xs font-medium border transition-colors",
                      libraryFilter === cat
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-muted-foreground border-border/70 hover:text-foreground"
                    )}
                  >
                    {cat === "ALL" ? tx("Semua Kategori", "All Categories") : cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {filteredDefinitions.map((def) => {
                const count = draftLayout.filter((i) => i.widgetId === def.id).length;
                const presets =
                  def.sizePresets && def.sizePresets.length > 0
                    ? def.sizePresets
                    : KPI_SIZE_PRESETS;
                return (
                  <div
                    key={def.id}
                    className="rounded-2xl border border-border/60 p-4 flex flex-col justify-between gap-3 bg-muted/20 hover:bg-muted/35 transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">
                          {def.title}
                        </span>
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-accent text-accent-foreground">
                          {def.category}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1.5">
                        {def.description}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-border/50">
                      <span className="text-[11px] text-muted-foreground">
                        {count > 0
                          ? tx(`${count} terpasang`, `${count} added`)
                          : tx("Belum terpasang", "Not added")}
                      </span>
                      <div className="flex items-center gap-1">
                        {presets.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => addWidget(def, p)}
                            title={`${p.label}: ${p.caption}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-card border border-border/70 text-[11px] font-medium text-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors"
                          >
                            <Plus className="h-3 w-3" />
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
              {filteredDefinitions.length === 0 && (
                <div className="col-span-full py-8 text-center text-xs text-muted-foreground">
                  {tx(
                    "Tidak ada widget yang sesuai dengan pencarian.",
                    "No widgets match your search."
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* iPhone-Style Size Preset Selector Modal */}
      {sizeTarget && defMap.get(sizeTarget.widgetId) && (
        <WidgetSizeSelectorModal
          def={defMap.get(sizeTarget.widgetId)!}
          currentPresetId={resolveWidgetSizePreset(
            defMap.get(sizeTarget.widgetId)!,
            sizeTarget
          )}
          onSelect={(preset) => applySizePreset(sizeTarget.instanceId, preset)}
          onClose={() => setSizeTarget(null)}
        />
      )}

      {/* Widget Config Modal */}
      {configTarget && defMap.get(configTarget.widgetId) && (
        <WidgetConfigModal
          instance={configTarget}
          def={defMap.get(configTarget.widgetId)!}
          categories={categories}
          warehouses={warehouses}
          statuses={statuses}
          onClose={() => setConfigTarget(null)}
          onSave={(cfg) => updateWidgetConfig(configTarget.instanceId, cfg)}
        />
      )}
    </div>
  );
}

function WidgetConfigModal({
  instance,
  def,
  categories,
  warehouses,
  statuses,
  onClose,
  onSave,
}: {
  instance: WidgetInstance;
  def: WidgetDefinition;
  categories: string[];
  warehouses: Array<{ id: string; name: string }>;
  statuses: string[];
  onClose: () => void;
  onSave: (cfg: WidgetConfig) => void;
}) {
  const { tx } = usePreferences();
  const [cfg, setCfg] = useState<WidgetConfig>({
    ...def.defaultConfig,
    ...instance.config,
  });

  const fields = def.configFields ?? [];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/45 dark:bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass-modal glass-pop-in text-card-foreground rounded-[26px] w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">
              {tx("Konfigurasi:", "Configure:")} {def.title}
            </h3>
            <p className="text-[11px] text-muted-foreground">
              {tx(
                "Pengaturan berlaku khusus untuk instance widget ini",
                "Settings apply only to this widget instance"
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="neu-btn h-8 w-8 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          {fields.includes("period") && (
            <div>
              <label className="block font-medium text-muted-foreground mb-1">
                {tx("Rentang Waktu", "Date Range")}
              </label>
              <select
                value={cfg.period ?? "30d"}
                onChange={(e) =>
                  setCfg({ ...cfg, period: e.target.value as WidgetConfig["period"] })
                }
                className="w-full rounded-xl border border-input bg-background px-3 py-2"
              >
                <option value="today">{tx("Hari Ini", "Today")}</option>
                <option value="7d">{tx("7 Hari Terakhir", "Last 7 Days")}</option>
                <option value="30d">{tx("30 Hari Terakhir", "Last 30 Days")}</option>
                <option value="90d">{tx("90 Hari Terakhir", "Last 90 Days")}</option>
                <option value="all">{tx("Semua Data", "All Time")}</option>
              </select>
            </div>
          )}

          {fields.includes("comparisonPeriod") && (
            <div>
              <label className="block font-medium text-muted-foreground mb-1">
                {tx("Periode Pembanding", "Comparison Period")}
              </label>
              <select
                value={cfg.comparisonPeriod ?? "none"}
                onChange={(e) =>
                  setCfg({
                    ...cfg,
                    comparisonPeriod: e.target.value as WidgetConfig["comparisonPeriod"],
                  })
                }
                className="w-full rounded-xl border border-input bg-background px-3 py-2"
              >
                <option value="none">{tx("Tanpa Pembanding", "None")}</option>
                <option value="prev_period">{tx("Periode Sebelumnya", "Previous Period")}</option>
                <option value="prev_month">{tx("Bulan Lalu", "Last Month")}</option>
              </select>
            </div>
          )}

          {fields.includes("category") && categories.length > 0 && (
            <div>
              <label className="block font-medium text-muted-foreground mb-1">
                {tx("Kategori", "Category")}
              </label>
              <select
                value={cfg.category ?? "ALL"}
                onChange={(e) => setCfg({ ...cfg, category: e.target.value })}
                className="w-full rounded-xl border border-input bg-background px-3 py-2"
              >
                <option value="ALL">{tx("Semua Kategori", "All Categories")}</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          )}

          {fields.includes("warehouseId") && warehouses.length > 0 && (
            <div>
              <label className="block font-medium text-muted-foreground mb-1">
                {tx("Gudang / Cabang", "Warehouse / Branch")}
              </label>
              <select
                value={cfg.warehouseId ?? "ALL"}
                onChange={(e) => setCfg({ ...cfg, warehouseId: e.target.value })}
                className="w-full rounded-xl border border-input bg-background px-3 py-2"
              >
                <option value="ALL">{tx("Semua Cabang", "All Branches")}</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {fields.includes("status") && statuses.length > 0 && (
            <div>
              <label className="block font-medium text-muted-foreground mb-1">
                {tx("Status Transaksi", "Transaction Status")}
              </label>
              <select
                value={cfg.status ?? "ALL"}
                onChange={(e) => setCfg({ ...cfg, status: e.target.value })}
                className="w-full rounded-xl border border-input bg-background px-3 py-2"
              >
                <option value="ALL">{tx("Semua Status", "All Statuses")}</option>
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}

          {fields.includes("sku") && (
            <div>
              <label className="block font-medium text-muted-foreground mb-1">
                {tx("Filter Produk / SKU", "Filter Product / SKU")}
              </label>
              <input
                value={cfg.sku ?? ""}
                onChange={(e) => setCfg({ ...cfg, sku: e.target.value })}
                placeholder={tx("Ketik SKU atau nama produk...", "Type SKU or product name...")}
                className="w-full rounded-xl border border-input bg-background px-3 py-2"
              />
            </div>
          )}

          {fields.includes("chartType") && (
            <div>
              <label className="block font-medium text-muted-foreground mb-1">
                {tx("Jenis Tampilan / Grafik", "Display / Chart Type")}
              </label>
              <select
                value={cfg.chartType ?? "bar"}
                onChange={(e) =>
                  setCfg({
                    ...cfg,
                    chartType: e.target.value as WidgetConfig["chartType"],
                  })
                }
                className="w-full rounded-xl border border-input bg-background px-3 py-2"
              >
                <option value="bar">{tx("Bar Chart", "Bar Chart")}</option>
                <option value="line">{tx("Tren Garis", "Line Trend")}</option>
                <option value="list">{tx("Ringkasan Daftar", "List Summary")}</option>
              </select>
            </div>
          )}

          {fields.includes("displayMode") && (
            <div>
              <label className="block font-medium text-muted-foreground mb-1">
                {tx("Format Tampilan", "Display Format")}
              </label>
              <select
                value={cfg.displayMode ?? "number"}
                onChange={(e) =>
                  setCfg({
                    ...cfg,
                    displayMode: e.target.value as WidgetConfig["displayMode"],
                  })
                }
                className="w-full rounded-xl border border-input bg-background px-3 py-2"
              >
                <option value="number">{tx("Angka Aktual", "Actual Number")}</option>
                <option value="percentage">{tx("Persentase (%)", "Percentage (%)")}</option>
              </select>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="neu-btn px-4 py-2 rounded-xl text-xs font-semibold text-foreground"
          >
            {tx("Batal", "Cancel")}
          </button>
          <button
            type="button"
            onClick={() => onSave(cfg)}
            className="neu-btn-primary px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold"
          >
            {tx("Terapkan", "Apply")}
          </button>
        </div>
      </div>
    </div>
  );
}
