"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Boxes, Factory, Landmark, ShieldCheck, User as UserIcon, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { CANONICAL_APP_ORDER } from "@/lib/core/apps";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import {
  CORBEL_EASING,
  useSafeReducedMotion,
} from "@/components/motion/MotionPrimitives";
import type { AppKey, PlatformApp, UserProfile } from "@/types/domain";

const APP_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Boxes,
  Factory,
  Landmark,
  ShieldCheck,
  Wallet,
};

const APP_STYLES: Record<
  AppKey,
  { bg: string; text: string; ring: string; dot: string }
> = {
  warehouse: {
    bg: "bg-bento-yellow text-zinc-900 dark:text-amber-100 border border-amber-300/60 dark:border-amber-500/30",
    text: "text-zinc-900 dark:text-amber-300",
    ring: "ring-amber-400/45 border-amber-400/50 bg-bento-yellow/45",
    dot: "bg-amber-500",
  },
  finance: {
    bg: "bg-bento-mint text-emerald-900 dark:text-emerald-100 border border-emerald-300/60 dark:border-emerald-500/30",
    text: "text-emerald-700 dark:text-emerald-300",
    ring: "ring-emerald-400/45 border-emerald-400/50 bg-bento-mint/45",
    dot: "bg-emerald-500",
  },
  control: {
    bg: "bg-bento-violet text-violet-900 dark:text-violet-100 border border-violet-300/60 dark:border-violet-500/30",
    text: "text-violet-700 dark:text-violet-300",
    ring: "ring-violet-400/45 border-violet-400/50 bg-bento-violet/45",
    dot: "bg-violet-500",
  },
  production: {
    bg: "bg-bento-coral text-rose-900 dark:text-rose-100 border border-rose-300/60 dark:border-rose-500/30",
    text: "text-rose-700 dark:text-rose-300",
    ring: "ring-rose-400/45 border-rose-400/50 bg-bento-coral/45",
    dot: "bg-rose-500",
  },
  payroll: {
    bg: "bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-100 border border-sky-300/60 dark:border-sky-500/30",
    text: "text-sky-700 dark:text-sky-300",
    ring: "ring-sky-400/45 border-sky-400/50 bg-sky-100/45",
    dot: "bg-sky-500",
  },
};

interface AppLauncherProps {
  apps: PlatformApp[];
  activeApp: AppKey;
  profile?: UserProfile;
}

export function AppLauncher({ apps, activeApp, profile }: AppLauncherProps) {
  const { t, language } = usePreferences();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const reduced = useSafeReducedMotion();

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    if (open) {
      document.addEventListener("mousedown", handleOutside);
      document.addEventListener("keydown", handleEsc);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const orderedApps = [...apps].sort((a, b) => {
    const ia = CANONICAL_APP_ORDER.indexOf(a.key);
    const ib = CANONICAL_APP_ORDER.indexOf(b.key);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  const initials = (profile?.full_name ?? "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t("apps.appSwitcher")}
        aria-expanded={open}
        title={`Central Business OS — ${t("apps.appSwitcher")}`}
        className={cn(
          "glass-card h-11 w-11 rounded-2xl inline-flex items-center justify-center transition-all duration-200 ease-glass",
          open
            ? "neu-inset text-foreground ring-2 ring-ring/25 scale-[0.96]"
            : "text-foreground/80 hover:text-foreground hover:scale-[1.03] active:shadow-neu-inset active:scale-[0.95]"
        )}
      >
        <svg
          viewBox="0 0 20 20"
          fill="currentColor"
          className="h-[18px] w-[18px]"
          aria-hidden="true"
        >
          <circle cx="4" cy="4" r="1.65" />
          <circle cx="10" cy="4" r="1.65" />
          <circle cx="16" cy="4" r="1.65" />
          <circle cx="4" cy="10" r="1.65" />
          <circle cx="10" cy="10" r="1.65" />
          <circle cx="16" cy="10" r="1.65" />
          <circle cx="4" cy="16" r="1.65" />
          <circle cx="10" cy="16" r="1.65" />
          <circle cx="16" cy="16" r="1.65" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.16 }}
              onClick={() => setOpen(false)}
              className="sm:hidden fixed inset-0 z-40 bg-slate-950/35 dark:bg-black/55 backdrop-blur-sm"
            />
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduced ? undefined : { opacity: 0, y: 6, scale: 0.97 }}
              transition={{
                duration: reduced ? 0 : 0.22,
                ease: CORBEL_EASING.EXPO,
              }}
              className="glass-popover fixed left-3 right-3 top-[64px] sm:left-auto sm:right-0 sm:top-auto sm:absolute sm:mt-2.5 sm:w-[372px] rounded-[26px] text-popover-foreground p-4 z-50"
            >
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/45 dark:border-white/10">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                    Central Business OS
                  </p>
                  <p className="text-sm font-bold text-foreground mt-0.5">
                    {t("apps.appSwitcherTitle")}
                  </p>
                </div>
                <span className="neu-inset text-[11px] font-semibold px-2.5 py-0.5 rounded-xl text-muted-foreground tabular-nums">
                  {orderedApps.length} {t("common.active")}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <Link
                  href={`/settings?tab=account&app=${encodeURIComponent(activeApp)}`}
                  onClick={() => setOpen(false)}
                  className="group flex flex-col items-center text-center p-2.5 sm:p-3 rounded-2xl border border-transparent hover:border-white/60 dark:hover:border-white/10 hover:bg-white/45 dark:hover:bg-white/[0.06] active:shadow-neu-inset transition-all duration-200 ease-glass"
                >
                  <div className="h-11 w-11 rounded-full bg-primary/18 text-primary border border-primary/30 flex items-center justify-center shadow-neu-btn mb-2 text-xs font-bold transition-transform duration-200 ease-glass group-hover:scale-105">
                    {initials || <UserIcon className="h-5 w-5" />}
                  </div>
                  <span className="text-xs font-semibold text-foreground leading-tight line-clamp-1">
                    {profile?.full_name?.split(" ")[0] ||
                      (language === "en" ? "Account" : "Akun")}
                  </span>
                  <span className="text-[10px] mt-1 font-medium text-muted-foreground">
                    {language === "en" ? "Account" : "Akun"}
                  </span>
                </Link>

                {orderedApps.map((app) => {
                  const Icon = APP_ICONS[app.icon] ?? Boxes;
                  const style = APP_STYLES[app.key] ?? APP_STYLES.warehouse;
                  const isCurrent = app.key === activeApp;

                  return (
                    <Link
                      key={app.key}
                      href={app.base_path}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "group flex flex-col items-center text-center p-2.5 sm:p-3 rounded-2xl border transition-all duration-200 ease-glass active:shadow-neu-inset",
                        isCurrent
                          ? `ring-2 ${style.ring} shadow-neu-inset`
                          : "border-transparent hover:border-white/60 dark:hover:border-white/10 hover:bg-white/45 dark:hover:bg-white/[0.06]"
                      )}
                    >
                      <div
                        className={cn(
                          "h-11 w-11 rounded-2xl flex items-center justify-center shadow-neu-btn mb-2 transition-transform duration-200 ease-glass group-hover:scale-105",
                          style.bg
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="text-xs font-semibold text-foreground leading-tight line-clamp-1">
                        {app.name}
                      </span>
                      <span
                        className={cn(
                          "text-[10px] mt-1 font-medium inline-flex items-center gap-1",
                          isCurrent ? style.text : "text-muted-foreground"
                        )}
                      >
                        {isCurrent && (
                          <span
                            className={cn("h-1.5 w-1.5 rounded-full", style.dot)}
                          />
                        )}
                        {isCurrent
                          ? t("common.active")
                          : language === "en"
                          ? "Open"
                          : "Buka"}
                      </span>
                    </Link>
                  );
                })}
              </div>

              {orderedApps.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">
                  {language === "en"
                    ? "No apps enabled for this account."
                    : "Tidak ada aplikasi yang diizinkan untuk akun ini."}
                </p>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
