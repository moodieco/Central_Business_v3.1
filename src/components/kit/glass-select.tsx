"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface GlassSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  disabled?: boolean;
}

/**
 * Custom Liquid Glass dropdown menu with portal positioning so options
 * look frosted, rounded, and legible on both Mac and mobile without clipping.
 */
export function GlassSelect({
  name,
  value,
  options,
  onChange,
  placeholder = "Pilih...",
  className,
  disabled = false,
  required = false,
  ariaLabel,
}: {
  name?: string;
  value: string;
  options: GlassSelectOption[];
  onChange: (nextValue: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  ariaLabel?: string;
}) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    isMobile: boolean;
  }>({ top: 0, left: 0, width: 220, maxHeight: 280, isMobile: false });

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value),
    [options, value]
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  const recalc = useCallback(() => {
    if (typeof window === "undefined") return;
    const isMobile = window.innerWidth < 640;
    if (isMobile) {
      setCoords({ top: 0, left: 0, width: 0, maxHeight: 320, isMobile: true });
      return;
    }
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 12;
    const width = Math.max(rect.width, 190);
    let left = rect.left;
    if (left + width > window.innerWidth - pad) {
      left = Math.max(pad, window.innerWidth - width - pad);
    }
    const spaceBelow = window.innerHeight - rect.bottom - pad;
    const spaceAbove = rect.top - pad;
    const preferred = Math.min(288, Math.max(120, options.length * 40 + 16));
    const openUp = spaceBelow < preferred && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(300, openUp ? spaceAbove - 8 : spaceBelow - 8));
    const top = openUp
      ? Math.max(pad, rect.top - Math.min(preferred, maxHeight) - 8)
      : rect.bottom + 8;
    setCoords({ top, left, width, maxHeight, isMobile: false });
  }, [options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    recalc();
    const idx = Math.max(
      0,
      options.findIndex((o) => o.value === value)
    );
    setHighlight(idx);
    window.addEventListener("resize", recalc);
    window.addEventListener("scroll", recalc, true);
    return () => {
      window.removeEventListener("resize", recalc);
      window.removeEventListener("scroll", recalc, true);
    };
  }, [open, recalc, options, value]);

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
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlight((h) => Math.min(options.length - 1, h + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlight((h) => Math.max(0, h - 1));
      } else if (e.key === "Enter") {
        e.preventDefault();
        const opt = options[highlight];
        if (opt && !opt.disabled) {
          onChange(opt.value);
          setOpen(false);
        }
      }
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, options, highlight, onChange]);

  const menu = (
    <div
      ref={panelRef}
      role="listbox"
      aria-label={ariaLabel ?? placeholder}
      className={cn(
        "glass-popover glass-pop-in rounded-[22px] p-1.5 overflow-y-auto text-popover-foreground",
        coords.isMobile && "w-[min(360px,calc(100vw-24px))] max-h-[65dvh]"
      )}
      style={
        coords.isMobile
          ? undefined
          : {
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
              maxHeight: coords.maxHeight,
              zIndex: 140,
            }
      }
    >
      {coords.isMobile && (
        <div className="px-3 py-2 mb-1 border-b border-white/40 dark:border-white/10 flex items-center justify-between">
          <span className="text-xs font-bold text-foreground">
            {ariaLabel ?? placeholder}
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-[11px] font-semibold text-muted-foreground hover:text-foreground px-2 py-0.5 rounded-lg"
          >
            Tutup
          </button>
        </div>
      )}
      <div className="space-y-0.5">
        {options.map((opt, idx) => {
          const isSelected = opt.value === value;
          const isHighlighted = idx === highlight && !coords.isMobile;
          return (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={isSelected}
              disabled={opt.disabled}
              onMouseEnter={() => setHighlight(idx)}
              onClick={() => {
                if (opt.disabled) return;
                onChange(opt.value);
                setOpen(false);
              }}
              className={cn(
                "w-full flex items-center justify-between gap-2.5 px-3 py-2.5 sm:py-2 rounded-xl text-left text-sm sm:text-xs font-medium transition-all duration-150 ease-glass",
                isSelected
                  ? "bg-primary/16 text-foreground font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
                  : isHighlighted
                  ? "bg-white/50 dark:bg-white/[0.08] text-foreground"
                  : "text-foreground/90 hover:bg-white/45 dark:hover:bg-white/[0.07]",
                opt.disabled && "opacity-45 cursor-not-allowed"
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate">{opt.label}</span>
                {opt.sublabel && (
                  <span className="block truncate text-[11px] font-normal text-muted-foreground mt-0.5">
                    {opt.sublabel}
                  </span>
                )}
              </span>
              {isSelected && (
                <Check className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-primary shrink-0" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="relative inline-flex w-full min-w-0">
      {name && (
        <input
          type="hidden"
          name={name}
          value={value}
          required={required}
        />
      )}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => {
          if (!disabled) setOpen((v) => !v);
        }}
        className={cn(
          "glass-input flex w-full items-center justify-between gap-2 h-10 rounded-xl px-3 text-sm text-left font-medium transition-all",
          open && "ring-2 ring-ring/25 bg-[var(--glass-bg-strong)]",
          disabled && "opacity-55 cursor-not-allowed",
          className
        )}
      >
        <span
          className={cn(
            "truncate flex-1",
            selectedOption ? "text-foreground" : "text-muted-foreground"
          )}
        >
          {selectedOption?.label ?? placeholder}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-muted-foreground shrink-0 transition-transform duration-200 ease-glass",
            open && "rotate-180 text-foreground"
          )}
        />
      </button>

      {mounted &&
        open &&
        createPortal(
          coords.isMobile ? (
            <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-slate-950/45 dark:bg-black/60 backdrop-blur-sm">
              {menu}
            </div>
          ) : (
            menu
          ),
          document.body
        )}
    </div>
  );
}
