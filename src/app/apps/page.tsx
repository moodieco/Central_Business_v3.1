import { redirect } from "next/navigation";
import { requireUserProfile } from "@/lib/auth/session";
import { getUserPlatformContext } from "@/lib/core/context";
import { getUserPreferencesServer } from "@/lib/preferences/server";
import { PreferencesProvider } from "@/components/providers/PreferencesProvider";
import { GlassAmbientBackdrop } from "@/components/layout/GlassAmbientBackdrop";
import { IconFolder } from "@/components/ui/icon-folder";
import type { AppKey } from "@/types/domain";

export const dynamic = "force-dynamic";

export default async function AppsSelectionPage() {
  const profile = await requireUserProfile();
  const [platformContext, initialPreferences] = await Promise.all([
    getUserPlatformContext(),
    getUserPreferencesServer(profile.id),
  ]);

  const accessibleApps = platformContext?.accessibleApps ?? [];

  // Single-app users go straight to their authorized app
  if (accessibleApps.length === 1) {
    redirect(accessibleApps[0].base_path);
  }

  // Fallback if no apps are configured
  if (accessibleApps.length === 0) {
    return (
      <PreferencesProvider initialPreferences={initialPreferences}>
        <main className="relative min-h-screen text-foreground flex items-center justify-center p-6 overflow-hidden">
          <GlassAmbientBackdrop />
          <div className="glass-card glass-enter max-w-md w-full rounded-[26px] p-7 text-center space-y-2.5">
            <h1 className="text-lg font-semibold text-foreground">Belum Ada Akses Aplikasi</h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Akun Anda belum memiliki akses aplikasi aktif. Hubungi Owner atau Admin Central Control.
            </p>
          </div>
        </main>
      </PreferencesProvider>
    );
  }

  return (
    <PreferencesProvider initialPreferences={initialPreferences}>
      <main className="relative min-h-screen text-foreground flex items-center justify-center p-6 md:p-10 overflow-hidden">
        <GlassAmbientBackdrop />
        <div className="w-full max-w-7xl mx-auto space-y-8">
          <div className="text-center space-y-1.5 glass-enter">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Central Business OS
            </p>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {initialPreferences.language === "en"
                ? "Select Workspace"
                : "Pilih Modul Aplikasi"}
            </h1>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5 md:gap-6 items-stretch">
            {accessibleApps.map((app, index) => {
              const enDesc: Record<string, string> = {
                control: "Employees, users, roles, permissions, devices, and audit logs",
                finance: "Cash & bank, transactions, AR/AP, valuation, production costs, accounting",
                payroll: "Session performance, salaries, incentives, and employee payouts",
                production: "Fabric procurement, fabric inventory, products & SKUs, production orders, vendors, Surat Jalan",
                warehouse: "Stock, stock-in, stock-out, adjustments, and marketing requests",
              };
              const desc =
                initialPreferences.language === "en"
                  ? enDesc[app.key] ?? app.description
                  : app.description;
              return (
                <IconFolder
                  key={app.key}
                  appKey={app.key as AppKey}
                  name={app.name}
                  description={desc}
                  href={app.base_path}
                  index={index}
                />
              );
            })}
          </div>
        </div>
      </main>
    </PreferencesProvider>
  );
}
