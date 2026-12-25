"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Globe,
  LogOut,
  Palette,
  Settings,
  User as UserIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/auth/rbac";
import type { UserProfile } from "@/types/domain";
import { PALETTE_DEFINITIONS } from "@/lib/preferences/types";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import {
  CORBEL_EASING,
  useSafeReducedMotion,
} from "@/components/motion/MotionPrimitives";

export function ProfileMenu({
  profile,
  email,
  activeApp = "warehouse",
  onLogout,
}: {
  profile: UserProfile;
  email: string | null;
  activeApp?: string;
  onLogout: () => void;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const resolvedApp =
    pathname.startsWith("/finance")
      ? "finance"
      : pathname.startsWith("/payroll")
      ? "payroll"
      : pathname.startsWith("/production")
      ? "production"
      : pathname.startsWith("/control")
      ? "control"
      : activeApp;
  const containerRef = useRef<HTMLDivElement>(null);
  const reduced = useSafeReducedMotion();
  const { palette, language, setLanguage, t } = usePreferences();

  const initials = profile.full_name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const currentPalette =
    PALETTE_DEFINITIONS.find((p) => p.id === palette) ?? PALETTE_DEFINITIONS[1];

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutside);
      document.addEventListener("keydown", handleKey);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("profile.menuLabel")}
        title={profile.full_name}
        className={cn(
          "inline-flex items-center justify-center h-9 w-9 rounded-xl text-foreground transition-all duration-200 ease-glass",
          open ? "neu-inset ring-2 ring-ring/30" : "neu-btn"
        )}
      >
        <span className="h-7 w-7 rounded-full bg-primary/18 text-primary flex items-center justify-center text-[11px] font-bold shrink-0">
          {initials || <UserIcon className="h-3.5 w-3.5" />}
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={reduced ? false : { opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: 6, scale: 0.97 }}
            transition={{
              duration: reduced ? 0 : 0.22,
              ease: CORBEL_EASING.EXPO,
            }}
            className="glass-popover absolute right-0 mt-2.5 w-72 rounded-[22px] text-popover-foreground p-2.5 z-50"
          >
            {/* User Info Header */}
            <div className="neu-inset flex items-center gap-3 px-3 py-2.5 rounded-2xl mb-2">
              <div className="h-9 w-9 rounded-full bg-primary/18 text-primary border border-primary/25 flex items-center justify-center text-xs font-bold shrink-0">
                {initials || <UserIcon className="h-4 w-4" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-foreground truncate">
                  {profile.full_name}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {ROLE_LABELS[profile.role]}
                </p>
                {email && (
                  <p className="text-[10px] text-muted-foreground/85 truncate">
                    {email}
                  </p>
                )}
              </div>
            </div>

            {/* Settings link */}
            <Link
              href={`/settings?app=${encodeURIComponent(resolvedApp)}`}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-foreground hover:bg-white/50 dark:hover:bg-white/[0.08] active:shadow-neu-inset transition-all duration-150 ease-glass"
            >
              <span className="flex items-center gap-2.5">
                <Settings className="h-4 w-4 text-muted-foreground" />
                <span>{t("profile.settings")}</span>
              </span>
              <span className="flex items-center gap-1">
                {currentPalette.swatches.slice(0, 3).map((hex, idx) => (
                  <span
                    key={idx}
                    style={{ backgroundColor: hex }}
                    className="h-2.5 w-2.5 rounded-full border border-black/15"
                  />
                ))}
              </span>
            </Link>

            <Link
              href={`/settings?tab=appearance&app=${encodeURIComponent(resolvedApp)}`}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-foreground hover:bg-white/50 dark:hover:bg-white/[0.08] active:shadow-neu-inset transition-all duration-150 ease-glass"
            >
              <span className="flex items-center gap-2.5">
                <Palette className="h-4 w-4 text-muted-foreground" />
                <span>{t("profile.appearance")}</span>
              </span>
              <span className="text-[11px] text-muted-foreground">
                {currentPalette.name}
              </span>
            </Link>

            {/* Quick Language Switcher */}
            <div className="px-2.5 py-2 rounded-xl flex items-center justify-between gap-2">
              <span className="flex items-center gap-2.5 text-xs font-medium text-foreground">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <span>{t("profile.language")}</span>
              </span>
              <div className="neu-inset inline-flex rounded-xl p-0.5">
                {(["id", "en"] as const).map((langCode) => {
                  const active = language === langCode;
                  return (
                    <button
                      key={langCode}
                      type="button"
                      onClick={() => void setLanguage(langCode)}
                      className={cn(
                        "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold uppercase transition-all duration-150 ease-glass",
                        active
                          ? "neu-btn text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {active && <Check className="h-2.5 w-2.5 text-primary" />}
                      {langCode}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="my-1.5 border-t border-white/45 dark:border-white/10" />

            {/* Sign Out */}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-destructive hover:bg-destructive/15 active:shadow-neu-inset transition-all duration-150 ease-glass"
            >
              <LogOut className="h-4 w-4" />
              <span>{t("common.signOut")}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
