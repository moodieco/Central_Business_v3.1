"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Archive,
  ArrowDownLeft,
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Boxes,
  Building2,
  CheckSquare,
  ChevronRight,
  ClipboardList,
  Factory,
  FileSpreadsheet,
  FileText,
  GitCompareArrows,
  Globe,
  History,
  KeyRound,
  Landmark,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  Package,
  PackageCheck,
  Palette,
  Printer,
  QrCode,
  Receipt,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Tags,
  Truck,
  User as UserIcon,
  Users,
  Wallet,
} from "lucide-react";
import { getNavItemsForRole, NAV_ITEMS, ROLE_LABELS } from "@/lib/auth/rbac";
import {
  CONTROL_NAV_ITEMS,
  DEFAULT_PLATFORM_APPS,
  detectActiveApp,
  FINANCE_NAV_ITEMS,
  PAYROLL_NAV_ITEMS,
  PRODUCTION_NAV_ITEMS,
  type AppNavItem,
} from "@/lib/core/apps";
import { PALETTE_DEFINITIONS } from "@/lib/preferences/types";
import { cn } from "@/lib/utils";
import type {
  AppKey,
  Permission,
  PlatformContext,
  UserProfile,
} from "@/types/domain";
import { AppLauncher } from "./AppLauncher";
import {
  LanguageIconToggle,
  LanguageSegmentedIconToggle,
  ThemeToggle,
} from "./ThemeToggle";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import { GlassAmbientBackdrop } from "./GlassAmbientBackdrop";
import {
  LiquidGlassExpandableSidebar,
  type GlassNavGroup,
  type GlassSidebarItem,
  type GlobalSearchItem,
} from "@/components/ui/liquid-glass-expandable-sidebar";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Archive,
  LayoutDashboard,
  Boxes,
  ArrowDownLeft,
  QrCode,
  History,
  Package,
  Printer,
  CheckSquare,
  SlidersHorizontal,
  ClipboardList,
  BarChart3,
  Users,
  ShieldAlert,
  Landmark,
  ShieldCheck,
  ArrowLeftRight,
  Receipt,
  FileSpreadsheet,
  Tags,
  Layers,
  BookOpen,
  KeyRound,
  Building2,
  LayoutGrid,
  Settings,
  Factory,
  FileText,
  Truck,
  PackageCheck,
  ShoppingBag,
  GitCompareArrows,
  Wallet,
};

const APP_BRANDING: Record<
  AppKey,
  {
    title: string;
    shortTitle: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    homeHref: string;
  }
> = {
  warehouse: {
    title: "Warehouse OS",
    shortTitle: "Warehouse",
    subtitle: "Central Business OS",
    icon: Boxes,
    homeHref: "/",
  },
  finance: {
    title: "Finance OS",
    shortTitle: "Finance",
    subtitle: "Central Business OS",
    icon: Landmark,
    homeHref: "/finance",
  },
  control: {
    title: "Central Control",
    shortTitle: "Control",
    subtitle: "CORE Administration",
    icon: ShieldCheck,
    homeHref: "/control",
  },
  production: {
    title: "Production OS",
    shortTitle: "Production",
    subtitle: "Central Business OS",
    icon: Factory,
    homeHref: "/production",
  },
  payroll: {
    title: "Payroll OS",
    shortTitle: "Payroll",
    subtitle: "Central Business OS",
    icon: Wallet,
    homeHref: "/payroll",
  },
};

interface AppShellProps {
  profile: UserProfile;
  platformContext?: PlatformContext | null;
  children: React.ReactNode;
}

export function AppShell({
  profile,
  platformContext,
  children,
}: AppShellProps) {
  const { t, tx, palette } = usePreferences();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [focusSearchSignal, setFocusSearchSignal] = useState(0);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [stickyApp, setStickyApp] = useState<AppKey | null>(null);
  const accountBtnRef = useRef<HTMLButtonElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const [accountCoords, setAccountCoords] = useState<{
    bottom: number;
    left: number;
    isMobile: boolean;
  }>({ bottom: 20, left: 20, isMobile: false });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const validApps: AppKey[] = [
      "warehouse",
      "finance",
      "production",
      "payroll",
      "control",
    ];
    if (pathname.startsWith("/settings")) {
      const sp = new URLSearchParams(window.location.search);
      const qApp = sp.get("app") as AppKey | null;
      if (qApp && validApps.includes(qApp)) {
        setStickyApp(qApp);
        try {
          sessionStorage.setItem("cbos-active-app", qApp);
        } catch {
          // ignore
        }
        return;
      }
      try {
        const saved = sessionStorage.getItem("cbos-active-app") as AppKey | null;
        if (saved && validApps.includes(saved)) setStickyApp(saved);
      } catch {
        // ignore
      }
      return;
    }
    const detected = detectActiveApp(pathname);
    setStickyApp(detected);
    try {
      sessionStorage.setItem("cbos-active-app", detected);
    } catch {
      // ignore
    }
  }, [pathname]);

  const activeApp = detectActiveApp(pathname, stickyApp);
  const brand = APP_BRANDING[activeApp];
  const BrandIcon = brand.icon;
  const currentPalette =
    PALETTE_DEFINITIONS.find((p) => p.id === palette) ?? PALETTE_DEFINITIONS[1];

  const accessibleApps =
    platformContext?.accessibleApps ??
    DEFAULT_PLATFORM_APPS.filter((a) =>
      profile.role === "owner" ? true : a.key === "warehouse"
    );

  const userPermissions: Permission[] = platformContext?.permissions ?? [];
  const permKey = userPermissions.join(",");
  const appKeysSig = accessibleApps.map((a) => a.key).join(",");

  const filterAppNav = (items: AppNavItem[]) =>
    items.filter((item) => {
      if (!item.requiredPermission) return true;
      if (platformContext) {
        return userPermissions.includes(item.requiredPermission);
      }
      return profile.role === "owner";
    });

  const navLabel = (rawLabel: string) => {
    const translated = t(`nav.${rawLabel}`);
    return translated === `nav.${rawLabel}` ? rawLabel : translated;
  };
  const groupLabel = (rawGroup: string) => {
    const translated = t(`navGroups.${rawGroup}`);
    return translated === `navGroups.${rawGroup}` ? rawGroup : translated;
  };

  let navItems: AppNavItem[] = [];
  let groups: string[] = [];

  if (activeApp === "finance") {
    navItems = filterAppNav(FINANCE_NAV_ITEMS);
    groups = ["Overview", "Operations", "Costing & Valuation", "Accounting"];
  } else if (activeApp === "payroll") {
    navItems = filterAppNav(PAYROLL_NAV_ITEMS);
    groups = ["Payroll"];
  } else if (activeApp === "control") {
    navItems = filterAppNav(CONTROL_NAV_ITEMS);
    groups = ["Core", "Access & Identity", "Platform", "Governance"];
  } else if (activeApp === "production") {
    navItems = filterAppNav(PRODUCTION_NAV_ITEMS);
    groups = ["Overview", "Raw Materials", "Production", "Management"];
  } else {
    navItems = filterAppNav(
      NAV_ITEMS.map((item) => ({
        label: item.label,
        href: item.href,
        icon: item.icon,
        group: item.group,
        requiredPermission: item.requiredPermission,
        exact: item.href === "/",
      }))
    );
    groups = ["General", "Operations", "Management"];
  }

  // Keyboard shortcuts: Cmd/Ctrl+K focuses sidebar cross-app search, Cmd/Ctrl+B collapses sidebar
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (window.innerWidth < 1024) {
          setMobileOpen(true);
        } else {
          setCollapsed(false);
        }
        setFocusSearchSignal((n) => n + 1);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setCollapsed((v) => !v);
      } else if (e.key === "Escape") {
        setAccountOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Account popover positioning & click-outside
  useEffect(() => {
    if (!accountOpen) return;
    function updatePos() {
      const isMobile = window.innerWidth < 640;
      if (isMobile) {
        setAccountCoords({ bottom: 0, left: 0, isMobile: true });
        return;
      }
      const rect = accountBtnRef.current?.getBoundingClientRect();
      if (!rect) return;
      const left = Math.min(window.innerWidth - 296, Math.max(12, rect.right + 12));
      const bottom = Math.max(12, window.innerHeight - rect.bottom);
      setAccountCoords({ bottom, left, isMobile: false });
    }
    updatePos();
    function onDown(e: MouseEvent) {
      const target = e.target as Node;
      if (
        accountBtnRef.current?.contains(target) ||
        accountMenuRef.current?.contains(target)
      ) {
        return;
      }
      setAccountOpen(false);
    }
    window.addEventListener("resize", updatePos);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("resize", updatePos);
      document.removeEventListener("mousedown", onDown);
    };
  }, [accountOpen]);

  // Cross-app searchable pool (respects exact app & permission access!)
  const globalSearchItems: GlobalSearchItem[] = useMemo(() => {
    const allowedKeys = new Set(accessibleApps.map((a) => a.key));
    const list: GlobalSearchItem[] = [];
    const pushItem = (
      appKey: AppKey,
      appLabel: string,
      rawLabel: string,
      href: string,
      iconName: string
    ) => {
      const Icon = ICON_MAP[iconName] ?? Boxes;
      list.push({
        id: `${appKey}:${href}`,
        appKey,
        appLabel,
        label: navLabel(rawLabel),
        href,
        icon: <Icon className="h-[17px] w-[17px]" />,
      });
    };

    if (allowedKeys.has("warehouse")) {
      for (const item of getNavItemsForRole(profile.role)) {
        pushItem("warehouse", "Warehouse", item.label, item.href, item.icon);
      }
    }
    if (allowedKeys.has("finance")) {
      for (const item of filterAppNav(FINANCE_NAV_ITEMS)) {
        pushItem("finance", "Finance", item.label, item.href, item.icon);
      }
    }
    if (allowedKeys.has("production")) {
      for (const item of filterAppNav(PRODUCTION_NAV_ITEMS)) {
        pushItem("production", "Production", item.label, item.href, item.icon);
      }
    }
    if (allowedKeys.has("payroll")) {
      for (const item of filterAppNav(PAYROLL_NAV_ITEMS)) {
        pushItem("payroll", "Payroll", item.label, item.href, item.icon);
      }
    }
    if (allowedKeys.has("control")) {
      for (const item of filterAppNav(CONTROL_NAV_ITEMS)) {
        pushItem("control", "Control", item.label, item.href, item.icon);
      }
    }
    return list;
  }, [appKeysSig, permKey, profile.role, t]);

  const currentNavItem = useMemo(() => {
    return navItems.find((item) =>
      item.exact
        ? pathname === item.href
        : pathname === item.href || pathname.startsWith(`${item.href}/`)
    );
  }, [navItems, pathname]);

  const sidebarGroups: GlassNavGroup[] = useMemo(() => {
    const mapItems = (items: AppNavItem[]): GlassSidebarItem[] =>
      items.map((item) => {
        const Icon = ICON_MAP[item.icon] ?? Boxes;
        return {
          id: item.href,
          label: navLabel(item.label),
          href: item.href,
          icon: <Icon className="h-[17px] w-[17px]" />,
        };
      });

    return groups
      .map((group) => ({
        label: groupLabel(group),
        items: mapItems(navItems.filter((item) => item.group === group)),
      }))
      .filter((g) => g.items.length > 0);
  }, [activeApp, permKey, profile.role, t]);

  const activeNavId = useMemo(() => {
    if (pathname.startsWith("/settings")) return "__account__";
    const exactMatch = navItems.find((item) => item.href === pathname);
    if (exactMatch) return exactMatch.href;
    const matches = navItems
      .filter((item) => !item.exact && pathname.startsWith(`${item.href}/`))
      .sort((a, b) => b.href.length - a.href.length);
    return matches[0]?.href ?? currentNavItem?.href;
  }, [navItems, pathname, currentNavItem]);

  async function handleLogout() {
    setAccountOpen(false);
    setMobileOpen(false);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const initials = profile.full_name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const renderFooterControls = (expanded: boolean) => {
    if (!expanded) {
      return (
        <div className="flex flex-col items-center gap-1">
          <ThemeToggle compact />
          <LanguageIconToggle compact />
        </div>
      );
    }

    return (
      <div className="neu-inset flex items-center justify-between gap-1.5 p-1.5 rounded-2xl mx-0.5">
        <ThemeToggle className="flex-1 h-9 rounded-xl shadow-none hover:shadow-neu-raised-sm" />
        <LanguageIconToggle className="flex-1 h-9 rounded-xl shadow-none hover:shadow-neu-raised-sm" />
        <Link
          href={`/settings?app=${encodeURIComponent(activeApp)}`}
          onClick={() => setMobileOpen(false)}
          title={t("profile.settings")}
          aria-label={t("profile.settings")}
          className="neu-btn flex-1 h-9 rounded-xl inline-flex items-center justify-center text-muted-foreground hover:text-foreground shadow-none hover:shadow-neu-raised-sm transition-all"
        >
          <Settings className="h-[17px] w-[17px]" />
        </Link>
      </div>
    );
  };

  const renderAccount = (expanded: boolean) => (
    <button
      ref={accountBtnRef}
      type="button"
      onClick={() => setAccountOpen((v) => !v)}
      aria-expanded={accountOpen}
      aria-haspopup="menu"
      aria-label={expanded ? undefined : profile.full_name}
      className="gn-sidebar-account"
    >
      <span className="gn-sidebar-avatar" aria-hidden="true">
        {initials || <UserIcon className="h-4 w-4" />}
      </span>
      {expanded && (
        <>
          <span className="gn-sidebar-label">
            <strong>{profile.full_name}</strong>
            <small>{ROLE_LABELS[profile.role] ?? profile.role}</small>
          </span>
          <ChevronRight
            className={cn(
              "transition-transform duration-200",
              accountOpen && "rotate-90"
            )}
            aria-hidden="true"
          />
        </>
      )}
    </button>
  );

  const renderSidebar = (isMobile = false) => (
    <LiquidGlassExpandableSidebar
      groups={sidebarGroups}
      globalSearchItems={globalSearchItems}
      activeId={activeNavId}
      brand={brand.title}
      brandDetail={brand.subtitle}
      brandHref={brand.homeHref}
      brandIcon={<BrandIcon className="h-4 w-4" />}
      expanded={isMobile ? true : !collapsed}
      onExpandedChange={(next) => {
        if (!isMobile) setCollapsed(!next);
      }}
      showCollapseButton={!isMobile}
      onCloseMobile={isMobile ? () => setMobileOpen(false) : undefined}
      focusSearchSignal={focusSearchSignal}
      searchPlaceholder={tx("Cari halaman semua apps...", "Search pages across apps...")}
      emptySearchText={tx("Tidak ada halaman yang cocok.", "No matching pages.")}
      emptyText={tx("Belum ada halaman tersedia.", "No pages available.")}
      collapseLabel={tx("Ciutkan navigasi", "Collapse navigation")}
      expandLabel={tx("Perluas navigasi", "Expand navigation")}
      crossAppGroupLabel={tx("Semua Aplikasi", "All Apps")}
      clearSearchLabel={tx("Hapus pencarian", "Clear search")}
      matchingPagesLabel={tx("Halaman yang cocok ditampilkan.", "Matching pages shown.")}
      selectionLight={1.05}
      footerControls={renderFooterControls}
      renderAccount={renderAccount}
      glass={{
        blur: 20,
        opacity: 0.14,
        saturation: 1.55,
        edge: 0.88,
        distortion: 22,
      }}
      onNavigate={(item, event) => {
        event.preventDefault();
        setAccountOpen(false);
        router.push(item.href);
        if (isMobile) setMobileOpen(false);
      }}
      onQuickNavigate={(href) => {
        setAccountOpen(false);
        router.push(href);
        if (isMobile) setMobileOpen(false);
      }}
    />
  );

  const accountPopover = (
    <div
      ref={accountMenuRef}
      role="menu"
      className={cn(
        "glass-popover glass-pop-in rounded-[24px] p-2.5 text-popover-foreground",
        accountCoords.isMobile
          ? "w-[min(320px,calc(100vw-24px))]"
          : "w-72"
      )}
      style={
        accountCoords.isMobile
          ? undefined
          : {
              position: "fixed",
              bottom: accountCoords.bottom,
              left: accountCoords.left,
              zIndex: 120,
            }
      }
    >
      <div className="neu-inset flex items-center gap-3 px-3 py-2.5 rounded-2xl mb-2">
        <div className="h-9 w-9 rounded-full bg-primary/18 text-primary border border-primary/25 flex items-center justify-center text-xs font-bold shrink-0">
          {initials || <UserIcon className="h-4 w-4" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-foreground truncate">
            {profile.full_name}
          </p>
          <p className="text-[11px] text-muted-foreground truncate">
            {ROLE_LABELS[profile.role]}
          </p>
          {platformContext?.email && (
            <p className="text-[10px] text-muted-foreground/85 truncate">
              {platformContext.email}
            </p>
          )}
        </div>
      </div>

      <Link
        href={`/settings?app=${encodeURIComponent(activeApp)}`}
        role="menuitem"
        onClick={() => {
          setAccountOpen(false);
          setMobileOpen(false);
        }}
        className="flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-xl text-xs font-medium text-foreground hover:bg-white/50 dark:hover:bg-white/[0.08] active:shadow-neu-inset transition-all"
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
        href={`/settings?tab=appearance&app=${encodeURIComponent(activeApp)}`}
        role="menuitem"
        onClick={() => {
          setAccountOpen(false);
          setMobileOpen(false);
        }}
        className="flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-xl text-xs font-medium text-foreground hover:bg-white/50 dark:hover:bg-white/[0.08] active:shadow-neu-inset transition-all"
      >
        <span className="flex items-center gap-2.5">
          <Palette className="h-4 w-4 text-muted-foreground" />
          <span>{t("profile.appearance")}</span>
        </span>
        <span className="text-[11px] text-muted-foreground">
          {currentPalette.name}
        </span>
      </Link>

      <div className="px-2.5 py-2 rounded-xl flex items-center justify-between gap-2">
        <span className="flex items-center gap-2.5 text-xs font-medium text-foreground">
          <Globe className="h-4 w-4 text-muted-foreground" />
          <span>{t("profile.language")}</span>
        </span>
        <LanguageSegmentedIconToggle />
      </div>

      <div className="my-1.5 border-t border-white/45 dark:border-white/10" />

      <button
        type="button"
        role="menuitem"
        onClick={() => void handleLogout()}
        className="w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl text-xs font-bold text-destructive hover:bg-destructive/15 active:shadow-neu-inset transition-all"
      >
        <LogOut className="h-4 w-4" />
        <span>{t("common.signOut")}</span>
      </button>
    </div>
  );

  return (
    <div
      data-app={activeApp}
      className="relative min-h-screen flex text-foreground overflow-x-clip"
    >
      <GlassAmbientBackdrop />

      {/* Floating Desktop Liquid Glass Sidebar */}
      <aside className="hidden lg:block shrink-0 no-print p-3 pr-0">
        <div className="sticky top-3">{renderSidebar(false)}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print p-3">
          <div
            className="fixed inset-0 bg-slate-950/45 dark:bg-black/65 backdrop-blur-sm transition-opacity"
            onClick={() => {
              setMobileOpen(false);
              setAccountOpen(false);
            }}
          />
          <div className="relative z-10 h-full w-[min(296px,calc(100vw-24px))] glass-enter">
            {renderSidebar(true)}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Ultra-Clean Floating Controls: ONLY Menu (mobile) + 9-Dots App Switcher */}
        <div className="sticky top-0 z-30 flex items-center justify-between lg:justify-end px-3 pt-3 pb-1 md:px-5 lg:px-6 pointer-events-none no-print">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="pointer-events-auto lg:hidden glass-card h-11 px-3.5 rounded-2xl inline-flex items-center gap-2 text-foreground active:shadow-neu-inset active:scale-[0.96] transition-all"
            aria-label={tx("Buka menu", "Open menu")}
          >
            <Menu className="h-[18px] w-[18px]" />
            <span className="text-xs font-bold tracking-tight truncate max-w-[140px]">
              {brand.shortTitle}
            </span>
          </button>

          <div className="pointer-events-auto">
            <AppLauncher
              apps={accessibleApps}
              activeApp={activeApp}
              profile={profile}
            />
          </div>
        </div>

        {/* Main Content */}
        <main className="flex-1 px-3 pt-2 pb-8 sm:px-5 lg:px-6 lg:pt-1 max-w-7xl w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {/* Portal-mounted Account Popover */}
      {mounted &&
        accountOpen &&
        createPortal(
          accountCoords.isMobile ? (
            <div
              className="fixed inset-0 z-[120] flex items-end justify-center p-3 pb-5 bg-slate-950/45 dark:bg-black/60 backdrop-blur-sm"
              onClick={(e) => {
                if (e.target === e.currentTarget) setAccountOpen(false);
              }}
            >
              {accountPopover}
            </div>
          ) : (
            accountPopover
          ),
          document.body
        )}
    </div>
  );
}
