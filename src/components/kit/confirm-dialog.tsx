"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { formatDate } from "@/lib/core/format";
import { cn } from "@/lib/utils";
import { usePreferences } from "@/components/providers/PreferencesProvider";

export function PaymentStatusBadge({
  status,
  className,
}: {
  status: string | null | undefined;
  className?: string;
}) {
  const norm = String(status ?? "unpaid").toUpperCase();
  const isPaid =
    norm === "PAID" ||
    norm === "APPROVED" ||
    norm === "COMPLETED" ||
    norm === "MATCHED";
  const isPartial = norm === "PARTIAL" || norm === "PARTIALLY_PAID";
  const isRejected =
    norm === "REJECTED" || norm === "CANCELLED" || norm === "REVERSED";

  const colorClass = isPaid
    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
    : isRejected
    ? "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30"
    : isPartial
    ? "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30"
    : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30";

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap uppercase",
        colorClass,
        className
      )}
    >
      {norm === "PAID" || norm === "UNPAID" || norm === "PARTIAL"
        ? norm
        : status ?? "UNPAID"}
    </span>
  );
}

export function ConfirmActionDialog({
  open,
  title,
  description,
  details,
  confirmLabel,
  cancelLabel,
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title?: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}) {
  const { tx } = usePreferences();
  const resolvedTitle = title ?? tx("Konfirmasi Tindakan", "Confirm Action");
  const resolvedConfirm = confirmLabel ?? tx("Ya, Lanjutkan (Y)", "Yes, Continue (Y)");
  const resolvedCancel = cancelLabel ?? tx("Tidak / Batal (N)", "Cancel (N)");
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (loading) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-950/45 dark:bg-black/60 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-action-title"
    >
      <div className="glass-modal glass-pop-in text-card-foreground rounded-[24px] w-full max-w-md p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "h-10 w-10 rounded-xl flex items-center justify-center shrink-0 border backdrop-blur-sm shadow-neu-btn",
                destructive
                  ? "bg-rose-500/15 border-rose-500/30 text-rose-600 dark:text-rose-400"
                  : "bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400"
              )}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3
                id="confirm-action-title"
                className="text-sm font-bold text-foreground"
              >
                {resolvedTitle}
              </h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="neu-btn h-8 w-8 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40 shrink-0"
            aria-label={tx("Tutup", "Close")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {details && details.length > 0 && (
          <div className="neu-inset rounded-xl p-3 space-y-1 text-xs">
            {details.map((line, i) => (
              <p key={i} className="text-foreground font-medium break-words">
                • {line}
              </p>
            ))}
          </div>
        )}

        <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300 bg-amber-500/12 border border-amber-500/25 backdrop-blur-sm rounded-xl px-3.5 py-2">
          {tx(
            "Apakah Anda yakin? Tindakan ini memengaruhi data operasional/keuangan dan mencegah klik ganda.",
            "Are you sure? This action affects operational/financial records and prevents duplicate submissions."
          )}
        </p>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            ref={cancelRef}
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="neu-btn px-4 py-2 rounded-xl text-xs font-semibold text-foreground disabled:opacity-50"
          >
            {resolvedCancel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={cn(
              "neu-btn-primary px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50",
              destructive
                ? "bg-rose-600 text-white hover:bg-rose-700"
                : "bg-primary text-primary-foreground"
            )}
          >
            {loading ? tx("Memproses...", "Processing...") : resolvedConfirm}
          </button>
        </div>
      </div>
    </div>
  );
}

const MONTH_NAMES_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const MONTH_NAMES_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTH_SHORT_ID = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];
const MONTH_SHORT_EN = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const DAY_HEADERS_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const DAY_HEADERS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parseIsoDate(val: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(val || "");
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function toIsoMonth(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

function useFloatingAnchor(
  triggerRef: React.RefObject<HTMLElement | null>,
  open: boolean,
  panelWidth: number,
  panelHeight: number
) {
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    isMobile: boolean;
  }>({ top: 0, left: 0, isMobile: false });

  const recalc = useCallback(() => {
    if (typeof window === "undefined") return;
    const isMobile = window.innerWidth < 640;
    if (isMobile) {
      setCoords({ top: 0, left: 0, isMobile: true });
      return;
    }
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 12;
    let left = rect.left;
    if (left + panelWidth > window.innerWidth - pad) {
      left = Math.max(pad, rect.right - panelWidth);
    }
    left = Math.max(pad, Math.min(left, window.innerWidth - panelWidth - pad));
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow < panelHeight + 16 && rect.top > panelHeight + 16
        ? Math.max(pad, rect.top - panelHeight - 8)
        : Math.min(window.innerHeight - panelHeight - pad, rect.bottom + 8);
    setCoords({ top, left, isMobile: false });
  }, [triggerRef, panelWidth, panelHeight]);

  useLayoutEffect(() => {
    if (!open) return;
    recalc();
    window.addEventListener("resize", recalc);
    window.addEventListener("scroll", recalc, true);
    return () => {
      window.removeEventListener("resize", recalc);
      window.removeEventListener("scroll", recalc, true);
    };
  }, [open, recalc]);

  return coords;
}

/**
 * Custom Liquid Glass Calendar Picker that displays DD/MM/YY in Manrope tabular-nums
 * while storing ISO YYYY-MM-DD value. Renders in a portal so it never clips on Mac or mobile.
 */
export function DateInputDDMMYY({
  name,
  value,
  defaultValue,
  onChange,
  required,
  className,
  title,
  disabled,
  placeholder = "DD/MM/YY",
}: {
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (nextIso: string) => void;
  required?: boolean;
  className?: string;
  title?: string;
  disabled?: boolean;
  placeholder?: string;
}) {
  const { language, tx } = usePreferences();
  const MONTH_NAMES = language === "en" ? MONTH_NAMES_EN : MONTH_NAMES_ID;
  const MONTH_SHORT = language === "en" ? MONTH_SHORT_EN : MONTH_SHORT_ID;
  const DAY_HEADERS = language === "en" ? DAY_HEADERS_EN : DAY_HEADERS_ID;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"days" | "months" | "years">("days");
  const [uncontrolledVal, setUncontrolledVal] = useState(defaultValue ?? "");
  const effectiveVal = value !== undefined ? value : uncontrolledVal;

  const today = useMemo(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth(), day: d.getDate() };
  }, []);

  const parsed = useMemo(() => parseIsoDate(effectiveVal), [effectiveVal]);
  const [viewYear, setViewYear] = useState(parsed?.year ?? today.year);
  const [viewMonth, setViewMonth] = useState(parsed?.month ?? today.month);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) {
      const target = parseIsoDate(effectiveVal) ?? today;
      setViewYear(target.year);
      setViewMonth(target.month);
      setMode("days");
    }
  }, [open, effectiveVal, today]);

  const coords = useFloatingAnchor(triggerRef, open, 296, 360);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function commit(nextIso: string) {
    if (value === undefined) setUncontrolledVal(nextIso);
    onChange?.(nextIso);
    setOpen(false);
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  const dayCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    const cells: Array<{ year: number; month: number; day: number; outside: boolean }> = [];

    for (let i = firstDay - 1; i >= 0; i--) {
      const m = viewMonth === 0 ? 11 : viewMonth - 1;
      const y = viewMonth === 0 ? viewYear - 1 : viewYear;
      cells.push({ year: y, month: m, day: prevMonthDays - i, outside: true });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ year: viewYear, month: viewMonth, day: d, outside: false });
    }
    const remainder = cells.length % 7 === 0 ? 0 : 7 - (cells.length % 7);
    for (let d = 1; d <= remainder; d++) {
      const m = viewMonth === 11 ? 0 : viewMonth + 1;
      const y = viewMonth === 11 ? viewYear + 1 : viewYear;
      cells.push({ year: y, month: m, day: d, outside: true });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const yearStart = Math.floor(viewYear / 12) * 12;
  const years = Array.from({ length: 12 }, (_, i) => yearStart + i);

  const calendarCard = (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={tx("Pilih tanggal", "Select date")}
      className="glass-popover glass-pop-in w-[min(308px,calc(100vw-24px))] rounded-[24px] p-3.5 text-popover-foreground select-none"
      style={
        coords.isMobile
          ? undefined
          : { position: "fixed", top: coords.top, left: coords.left, zIndex: 140 }
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-1.5 mb-3">
        <button
          type="button"
          onClick={() => {
            if (mode === "days") prevMonth();
            else if (mode === "months") setViewYear((y) => y - 1);
            else setViewYear((y) => y - 12);
          }}
          aria-label={tx("Sebelumnya", "Previous")}
          className="neu-btn h-8 w-8 rounded-xl inline-flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={() => setMode((m) => (m === "months" ? "days" : "months"))}
            className="px-2.5 py-1 rounded-xl text-xs font-bold text-foreground hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
          >
            {MONTH_NAMES[viewMonth]}
          </button>
          <button
            type="button"
            onClick={() => setMode((m) => (m === "years" ? "days" : "years"))}
            className="px-2 py-1 rounded-xl text-xs font-bold tabular-nums text-foreground hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
          >
            {viewYear}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (mode === "days") nextMonth();
            else if (mode === "months") setViewYear((y) => y + 1);
            else setViewYear((y) => y + 12);
          }}
          aria-label={tx("Berikutnya", "Next")}
          className="neu-btn h-8 w-8 rounded-xl inline-flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      {mode === "days" && (
        <>
          <div className="grid grid-cols-7 gap-1 mb-1">
            {DAY_HEADERS.map((d) => (
              <div
                key={d}
                className="h-7 flex items-center justify-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground"
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {dayCells.map((cell) => {
              const iso = toIsoDate(cell.year, cell.month, cell.day);
              const isSelected = effectiveVal === iso;
              const isToday =
                cell.year === today.year &&
                cell.month === today.month &&
                cell.day === today.day;
              return (
                <button
                  key={`${iso}-${cell.outside ? "o" : "i"}`}
                  type="button"
                  onClick={() => commit(iso)}
                  className={cn(
                    "h-9 w-full rounded-xl text-xs font-semibold tabular-nums flex items-center justify-center transition-all duration-150 ease-glass",
                    isSelected
                      ? "neu-btn-primary bg-primary text-primary-foreground font-bold"
                      : isToday
                      ? "neu-inset text-primary font-bold ring-1 ring-primary/50"
                      : cell.outside
                      ? "text-muted-foreground/45 hover:bg-white/35 dark:hover:bg-white/[0.06]"
                      : "text-foreground hover:bg-white/55 dark:hover:bg-white/10 active:shadow-neu-inset"
                  )}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </>
      )}

      {mode === "months" && (
        <div className="grid grid-cols-3 gap-1.5 py-1">
          {MONTH_SHORT.map((mLabel, idx) => {
            const active = idx === viewMonth;
            return (
              <button
                key={mLabel}
                type="button"
                onClick={() => {
                  setViewMonth(idx);
                  setMode("days");
                }}
                className={cn(
                  "h-10 rounded-xl text-xs font-semibold transition-all duration-150",
                  active
                    ? "neu-btn-primary bg-primary text-primary-foreground font-bold"
                    : "neu-btn text-foreground"
                )}
              >
                {mLabel}
              </button>
            );
          })}
        </div>
      )}

      {mode === "years" && (
        <div className="grid grid-cols-3 gap-1.5 py-1">
          {years.map((yr) => {
            const active = yr === viewYear;
            return (
              <button
                key={yr}
                type="button"
                onClick={() => {
                  setViewYear(yr);
                  setMode("months");
                }}
                className={cn(
                  "h-10 rounded-xl text-xs font-semibold tabular-nums transition-all duration-150",
                  active
                    ? "neu-btn-primary bg-primary text-primary-foreground font-bold"
                    : "neu-btn text-foreground"
                )}
              >
                {yr}
              </button>
            );
          })}
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-white/45 dark:border-white/10">
        <button
          type="button"
          onClick={() => commit(toIsoDate(today.year, today.month, today.day))}
          className="neu-btn px-3 py-1.5 rounded-xl text-[11px] font-semibold text-foreground"
        >
          {tx("Hari Ini", "Today")}
        </button>
        <div className="flex items-center gap-1.5">
          {effectiveVal && !required && (
            <button
              type="button"
              onClick={() => commit("")}
              className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            >
              {tx("Hapus", "Clear")}
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            {tx("Tutup", "Close")}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative inline-flex w-full min-w-0">
      {name && (
        <input
          type="hidden"
          name={name}
          value={effectiveVal}
          required={required}
        />
      )}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        title={title}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (!disabled) setOpen((v) => !v);
        }}
        className={cn(
          "glass-input relative flex w-full items-center justify-between gap-2 h-10 rounded-xl px-3 text-sm text-left transition-all",
          open && "ring-2 ring-ring/25 bg-[var(--glass-bg-strong)]",
          disabled && "opacity-60 cursor-not-allowed",
          className
        )}
      >
        <span
          className={cn(
            "flex-1 font-sans font-medium tabular-nums tracking-wide whitespace-nowrap truncate",
            effectiveVal ? "text-foreground" : "text-muted-foreground"
          )}
        >
          {effectiveVal ? formatDate(effectiveVal) : placeholder}
        </span>
        <Calendar className="h-4 w-4 text-muted-foreground shrink-0" />
      </button>

      {mounted &&
        open &&
        createPortal(
          coords.isMobile ? (
            <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-slate-950/45 dark:bg-black/60 backdrop-blur-sm">
              {calendarCard}
            </div>
          ) : (
            calendarCard
          ),
          document.body
        )}
    </div>
  );
}

/**
 * Custom Liquid Glass Month Picker (YYYY-MM) replacing raw browser type="month" popups.
 */
export function MonthInputGlass({
  name,
  value,
  onChange,
  className,
  disabled,
}: {
  name?: string;
  value: string;
  onChange: (nextYm: string) => void;
  className?: string;
  disabled?: boolean;
}) {
  const { language, tx } = usePreferences();
  const MONTH_NAMES = language === "en" ? MONTH_NAMES_EN : MONTH_NAMES_ID;
  const MONTH_SHORT = language === "en" ? MONTH_SHORT_EN : MONTH_SHORT_ID;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);

  const match = /^(\d{4})-(\d{2})$/.exec(value || "");
  const selectedYear = match ? Number(match[1]) : new Date().getFullYear();
  const selectedMonth = match ? Number(match[2]) - 1 : new Date().getMonth();
  const [viewYear, setViewYear] = useState(selectedYear);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) setViewYear(selectedYear);
  }, [open, selectedYear]);

  const coords = useFloatingAnchor(triggerRef, open, 272, 260);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const card = (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={tx("Pilih bulan", "Select month")}
      className="glass-popover glass-pop-in w-[min(276px,calc(100vw-24px))] rounded-[24px] p-3.5 text-popover-foreground select-none"
      style={
        coords.isMobile
          ? undefined
          : { position: "fixed", top: coords.top, left: coords.left, zIndex: 140 }
      }
    >
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={() => setViewYear((y) => y - 1)}
          className="neu-btn h-8 w-8 rounded-xl inline-flex items-center justify-center text-muted-foreground hover:text-foreground"
          aria-label={tx("Tahun sebelumnya", "Previous year")}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-xs font-bold tabular-nums text-foreground">
          {viewYear}
        </span>
        <button
          type="button"
          onClick={() => setViewYear((y) => y + 1)}
          className="neu-btn h-8 w-8 rounded-xl inline-flex items-center justify-center text-muted-foreground hover:text-foreground"
          aria-label={tx("Tahun berikutnya", "Next year")}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {MONTH_SHORT.map((mLabel, idx) => {
          const active = idx === selectedMonth && viewYear === selectedYear;
          return (
            <button
              key={mLabel}
              type="button"
              onClick={() => {
                onChange(toIsoMonth(viewYear, idx));
                setOpen(false);
              }}
              className={cn(
                "h-10 rounded-xl text-xs font-semibold transition-all duration-150",
                active
                  ? "neu-btn-primary bg-primary text-primary-foreground font-bold"
                  : "neu-btn text-foreground"
              )}
            >
              {mLabel}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="relative inline-flex min-w-[160px]">
      {name && <input type="hidden" name={name} value={value} />}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) setOpen((v) => !v);
        }}
        className={cn(
          "glass-input flex w-full items-center justify-between gap-2 h-10 rounded-xl px-3 text-sm text-left",
          open && "ring-2 ring-ring/25",
          className
        )}
      >
        <span className="font-medium tabular-nums text-foreground whitespace-nowrap">
          {`${MONTH_NAMES[selectedMonth] ?? ""} ${selectedYear}`.trim()}
        </span>
        <Calendar className="h-4 w-4 text-muted-foreground shrink-0" />
      </button>

      {mounted &&
        open &&
        createPortal(
          coords.isMobile ? (
            <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-slate-950/45 dark:bg-black/60 backdrop-blur-sm">
              {card}
            </div>
          ) : (
            card
          ),
          document.body
        )}
    </div>
  );
}
