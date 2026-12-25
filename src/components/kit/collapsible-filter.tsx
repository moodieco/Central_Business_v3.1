"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import {
  CORBEL_EASING,
  useSafeReducedMotion,
} from "@/components/motion/MotionPrimitives";

interface CollapsibleFilterPanelProps {
  /** Number of currently active filters (shows pill counter on the button). */
  activeCount?: number;
  /** Optional custom button label (defaults to localized "Filter"). */
  label?: string;
  /** Controls rendered on the right side of the collapsed toggle row (e.g. Export, Granularity, Edit Widgets). */
  headerRight?: ReactNode;
  /** Optional clear/reset callback shown when activeCount > 0 and panel is collapsed. */
  onClearAll?: () => void;
  /** Start expanded (defaults to false per user request: filters stay collapsed until clicked). */
  defaultOpen?: boolean;
  /** Content displayed inside the frosted glass filter drawer. */
  children: ReactNode;
  className?: string;
  panelClassName?: string;
}

export function CollapsibleFilterPanel({
  activeCount = 0,
  label,
  headerRight,
  onClearAll,
  defaultOpen = false,
  children,
  className,
  panelClassName,
}: CollapsibleFilterPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const { tx } = usePreferences();
  const reduced = useSafeReducedMotion();

  const btnLabel = label ?? tx("Filter", "Filters");

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className={cn(
              "inline-flex items-center gap-2 h-10 px-3.5 rounded-2xl text-xs font-semibold transition-all",
              open
                ? "neu-btn-primary bg-primary text-primary-foreground"
                : "neu-btn text-foreground"
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span>{btnLabel}</span>
            {activeCount > 0 && (
              <span
                className={cn(
                  "inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums",
                  open
                    ? "bg-white/25 text-primary-foreground"
                    : "bg-primary text-primary-foreground"
                )}
              >
                {activeCount}
              </span>
            )}
          </button>

          {activeCount > 0 && onClearAll && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
            >
              <X className="h-3 w-3" />
              <span>{tx("Reset", "Reset")}</span>
            </button>
          )}
        </div>

        {headerRight && (
          <div className="flex flex-wrap items-center gap-2">{headerRight}</div>
        )}
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="filter-drawer"
            initial={reduced ? false : { opacity: 0, height: 0, y: -6 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={reduced ? undefined : { opacity: 0, height: 0, y: -6 }}
            transition={{ duration: reduced ? 0 : 0.24, ease: CORBEL_EASING.EXPO }}
            className="overflow-hidden"
          >
            <div className={cn("glass-card rounded-[22px] p-4", panelClassName)}>
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
