"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FilterableProductOption {
  value: string;
  label: string;
  sublabel?: string;
  keywords?: string;
}

export function SearchableProductFilter({
  options,
  selected,
  onChange,
  placeholder = "Cari produk, kode, atau SKU...",
  emptyText = "Tidak ada produk/SKU yang cocok.",
  className,
}: {
  options: FilterableProductOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  emptyText?: string;
  className?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 30);
    return options
      .filter((o) => {
        const hay = `${o.label} ${o.sublabel ?? ""} ${o.keywords ?? ""}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 30);
  }, [options, query]);

  function toggleValue(val: string) {
    if (selected.includes(val)) {
      onChange(selected.filter((v) => v !== val));
    } else {
      onChange([...selected, val]);
    }
  }

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <div className="glass-input flex flex-wrap items-center gap-1.5 rounded-xl px-3 py-1.5 min-h-[38px]">
        <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        {selected.map((val) => {
          const opt = options.find((o) => o.value === val);
          return (
            <span
              key={val}
              className="inline-flex items-center gap-1 rounded-md bg-primary/10 text-primary px-1.5 py-0.5 text-[11px] font-medium"
            >
              <span className="truncate max-w-[140px]">
                {opt?.label ?? val}
              </span>
              <button
                type="button"
                onClick={() => toggleValue(val)}
                className="hover:text-foreground"
                aria-label={`Hapus ${opt?.label ?? val}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          );
        })}
        <input
          type="text"
          data-plain-input
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={selected.length === 0 ? placeholder : "Tambah..."}
          className="flex-1 min-w-[120px] bg-transparent shadow-none text-xs text-foreground placeholder:text-muted-foreground outline-none"
        />
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onChange([]);
              setQuery("");
            }}
            className="text-[11px] text-muted-foreground hover:text-foreground px-1"
            title="Hapus semua pilihan"
          >
            Reset
          </button>
        )}
      </div>

      {open && (
        <div className="glass-popover glass-pop-in absolute left-0 right-0 mt-2 max-h-64 overflow-y-auto rounded-[20px] text-popover-foreground p-1.5 z-50">
          {filtered.length === 0 ? (
            <p className="px-3 py-5 text-center text-xs text-muted-foreground">
              {emptyText}
            </p>
          ) : (
            <div className="space-y-0.5">
              {filtered.map((opt) => {
                const isSelected = selected.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleValue(opt.value)}
                    className={cn(
                      "w-full flex items-center justify-between gap-2.5 px-3 py-2.5 sm:py-2 rounded-xl text-left text-xs font-medium transition-all duration-150 ease-glass",
                      isSelected
                        ? "bg-primary/15 text-foreground font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]"
                        : "hover:bg-white/50 dark:hover:bg-white/[0.08] text-foreground/90"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate">{opt.label}</p>
                      {opt.sublabel && (
                        <p className="truncate text-[11px] font-normal text-muted-foreground mt-0.5">
                          {opt.sublabel}
                        </p>
                      )}
                    </div>
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
