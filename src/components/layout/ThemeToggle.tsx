"use client";

import { useEffect, useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import {
  CORBEL_EASING,
  useSafeReducedMotion,
} from "@/components/motion/MotionPrimitives";

function FlagIndonesiaIcon({ className }: { className?: string }) {
  const clipId = useId();
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("rounded-full shadow-sm ring-1 ring-black/15 dark:ring-white/20", className)}
      aria-hidden="true"
    >
      <clipPath id={clipId}>
        <circle cx="12" cy="12" r="11" />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="24" height="12" fill="#E11D2E" />
        <rect x="0" y="12" width="24" height="12" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

function FlagEnglishIcon({ className }: { className?: string }) {
  const clipId = useId();
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("rounded-full shadow-sm ring-1 ring-black/15 dark:ring-white/20", className)}
      aria-hidden="true"
    >
      <clipPath id={clipId}>
        <circle cx="12" cy="12" r="11" />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="24" height="24" fill="#012169" />
        <path d="M0 0L24 24M24 0L0 24" stroke="#FFFFFF" strokeWidth="4.6" />
        <path d="M0 0L24 24M24 0L0 24" stroke="#C8102E" strokeWidth="2.2" />
        <path d="M12 0V24M0 12H24" stroke="#FFFFFF" strokeWidth="6.4" />
        <path d="M12 0V24M0 12H24" stroke="#C8102E" strokeWidth="3.6" />
      </g>
    </svg>
  );
}

/**
 * Icon-only theme toggle with smooth Sun/Moon rotation, spring scale, and radial flash motion.
 */
export function ThemeToggle({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { resolvedTheme, setThemeMode, t } = usePreferences();
  const [mounted, setMounted] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);
  const reduced = useSafeReducedMotion();

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted ? resolvedTheme === "dark" : false;
  const label = isDark ? t("settings.modeLight") : t("settings.modeDark");

  function toggleTheme() {
    setPulseKey((k) => k + 1);
    void setThemeMode(isDark ? "light" : "dark");
  }

  return (
    <motion.button
      type="button"
      onClick={toggleTheme}
      whileHover={reduced ? undefined : { scale: 1.06 }}
      whileTap={reduced ? undefined : { scale: 0.9 }}
      transition={{ duration: 0.18, ease: CORBEL_EASING.EXPO }}
      aria-label={label}
      title={label}
      className={cn(
        "relative overflow-hidden inline-flex items-center justify-center rounded-xl text-foreground transition-colors",
        compact
          ? "gn-sidebar-icon-btn"
          : "neu-btn h-9 w-9",
        className
      )}
    >
      {/* Subtle radial ripple pulse on switch */}
      {pulseKey > 0 && !reduced && (
        <motion.span
          key={pulseKey}
          initial={{ scale: 0.25, opacity: 0.65 }}
          animate={{ scale: 2.6, opacity: 0 }}
          transition={{ duration: 0.55, ease: CORBEL_EASING.EXPO }}
          className={cn(
            "pointer-events-none absolute inset-0 rounded-full",
            isDark ? "bg-sky-300/35" : "bg-amber-400/40"
          )}
        />
      )}

      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.span
            key="sun"
            initial={reduced ? false : { rotate: -90, scale: 0.45, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={reduced ? undefined : { rotate: 90, scale: 0.45, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.34, ease: CORBEL_EASING.EXPO }}
            className="relative z-10 flex items-center justify-center"
          >
            <Sun className="h-[18px] w-[18px] text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]" />
          </motion.span>
        ) : (
          <motion.span
            key="moon"
            initial={reduced ? false : { rotate: 90, scale: 0.45, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={reduced ? undefined : { rotate: -90, scale: 0.45, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.34, ease: CORBEL_EASING.EXPO }}
            className="relative z-10 flex items-center justify-center"
          >
            <Moon className="h-[17px] w-[17px] text-slate-700 dark:text-sky-200" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

/**
 * Icon-only language toggle switching between Indonesian (Merah Putih) and English flag icons
 * with smooth flip/scale spring motion and ripple flash.
 */
export function LanguageIconToggle({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { language, setLanguage } = usePreferences();
  const [pulseKey, setPulseKey] = useState(0);
  const reduced = useSafeReducedMotion();

  const isEn = language === "en";
  const nextLang = isEn ? "id" : "en";
  const label = isEn ? "English (Switch to Indonesia)" : "Bahasa Indonesia (Switch to English)";

  function toggleLang() {
    setPulseKey((k) => k + 1);
    void setLanguage(nextLang);
  }

  return (
    <motion.button
      type="button"
      onClick={toggleLang}
      whileHover={reduced ? undefined : { scale: 1.06 }}
      whileTap={reduced ? undefined : { scale: 0.9 }}
      transition={{ duration: 0.18, ease: CORBEL_EASING.EXPO }}
      aria-label={label}
      title={label}
      className={cn(
        "relative overflow-hidden inline-flex items-center justify-center rounded-xl transition-colors",
        compact ? "gn-sidebar-icon-btn" : "neu-btn h-9 w-9",
        className
      )}
    >
      {pulseKey > 0 && !reduced && (
        <motion.span
          key={pulseKey}
          initial={{ scale: 0.25, opacity: 0.6 }}
          animate={{ scale: 2.6, opacity: 0 }}
          transition={{ duration: 0.5, ease: CORBEL_EASING.EXPO }}
          className="pointer-events-none absolute inset-0 rounded-full bg-primary/30"
        />
      )}

      <AnimatePresence mode="wait" initial={false}>
        {isEn ? (
          <motion.span
            key="en"
            initial={reduced ? false : { rotateY: -90, scale: 0.55, opacity: 0 }}
            animate={{ rotateY: 0, scale: 1, opacity: 1 }}
            exit={reduced ? undefined : { rotateY: 90, scale: 0.55, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.3, ease: CORBEL_EASING.EXPO }}
            className="relative z-10 flex items-center justify-center"
          >
            <FlagEnglishIcon className="h-[19px] w-[19px]" />
          </motion.span>
        ) : (
          <motion.span
            key="id"
            initial={reduced ? false : { rotateY: 90, scale: 0.55, opacity: 0 }}
            animate={{ rotateY: 0, scale: 1, opacity: 1 }}
            exit={reduced ? undefined : { rotateY: -90, scale: 0.55, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.3, ease: CORBEL_EASING.EXPO }}
            className="relative z-10 flex items-center justify-center"
          >
            <FlagIndonesiaIcon className="h-[19px] w-[19px]" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

/**
 * Icon-only segmented language switcher with sliding glass indicator for popovers/menus.
 */
export function LanguageSegmentedIconToggle() {
  const { language, setLanguage } = usePreferences();
  const reduced = useSafeReducedMotion();

  const items: Array<{
    code: "id" | "en";
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      code: "id",
      label: "Bahasa Indonesia",
      icon: <FlagIndonesiaIcon className="h-[17px] w-[17px]" />,
    },
    {
      code: "en",
      label: "English",
      icon: <FlagEnglishIcon className="h-[17px] w-[17px]" />,
    },
  ];

  return (
    <div
      className="neu-inset relative inline-flex items-center rounded-xl p-1 gap-0.5"
      role="group"
      aria-label="Pilih bahasa"
    >
      {items.map((item) => {
        const active = language === item.code;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => void setLanguage(item.code)}
            aria-label={item.label}
            aria-pressed={active}
            title={item.label}
            className={cn(
              "relative h-7 w-9 rounded-lg inline-flex items-center justify-center transition-colors",
              active ? "opacity-100" : "opacity-55 hover:opacity-85"
            )}
          >
            {active && (
              <motion.span
                layoutId="cbos-lang-seg-pill"
                transition={{
                  type: "spring",
                  stiffness: reduced ? 900 : 420,
                  damping: reduced ? 80 : 30,
                }}
                className="neu-btn absolute inset-0 rounded-lg"
              />
            )}
            <motion.span
              animate={
                reduced
                  ? undefined
                  : { scale: active ? 1.06 : 0.88 }
              }
              transition={{ duration: 0.2, ease: CORBEL_EASING.EXPO }}
              className="relative z-10 flex items-center justify-center"
            >
              {item.icon}
            </motion.span>
          </button>
        );
      })}
    </div>
  );
}
