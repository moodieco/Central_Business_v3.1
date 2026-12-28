import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { getUserProfileState } from "@/lib/auth/session";
import { getUserPlatformContext } from "@/lib/core/context";
import { getUserPreferencesServer } from "@/lib/preferences/server";
import { PreferencesProvider } from "@/components/providers/PreferencesProvider";
import { AppShell } from "@/components/layout/AppShell";
import { GlassAmbientBackdrop } from "@/components/layout/GlassAmbientBackdrop";
import { SignOutButton } from "@/components/auth/SignOutButton";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { hasAuthUser, email, profile, error } = await getUserProfileState();

  if (!hasAuthUser) {
    redirect("/login");
  }

  if (!profile || !profile.is_active) {
    const isPermissionError = error?.toLowerCase().includes("permission denied");

    return (
      <div className="relative min-h-screen flex items-center justify-center px-4 overflow-hidden">
        <GlassAmbientBackdrop />
        <div className="glass-card glass-enter w-full max-w-lg rounded-[26px] p-8 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 shadow-neu-btn">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">
                {!profile ? "Profil Akun Tidak Dapat Dimuat" : "Akun Dinonaktifkan"}
              </h1>
              <p className="text-xs text-muted-foreground">{email ?? "Authenticated User"}</p>
            </div>
          </div>

          {error ? (
            <div className="rounded-xl bg-destructive/12 border border-destructive/25 p-3.5 text-xs text-destructive space-y-1">
              <p className="font-semibold">Error Database: {error}</p>
              {isPermissionError && (
                <p>
                  Jalankan migrasi{" "}
                  <code className="font-mono bg-red-100 px-1 rounded">
                    db/migrations/0005_fix_grants_and_profiles.sql
                  </code>{" "}
                  dengan{" "}
                  <code className="font-mono bg-red-100 px-1 rounded">npm run db:migrate</code>{" "}
                  untuk memberikan hak akses schema{" "}
                  <code className="font-mono bg-red-100 px-1 rounded">public</code>{" "}
                  pada database lokal.
                </p>
              )}
            </div>
          ) : !profile ? (
            <p className="text-sm text-slate-600">
              Login berhasil, tetapi data profil Anda belum ada di tabel{" "}
              <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">
                public.profiles
              </code>
              . Jalankan migrasi{" "}
              <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">
                0005_fix_grants_and_profiles.sql
              </code>{" "}
              dengan <code className="font-mono">npm run db:migrate</code> atau hubungi Owner.
            </p>
          ) : (
            <p className="text-sm text-slate-600">
              Akun Anda saat ini berstatus nonaktif. Hubungi Owner untuk mengaktifkan
              kembali akses.
            </p>
          )}

          <div className="pt-2 flex items-center gap-3">
            <SignOutButton />
          </div>
        </div>
      </div>
    );
  }

  const [platformContext, initialPreferences] = await Promise.all([
    getUserPlatformContext(),
    getUserPreferencesServer(profile.id),
  ]);

  return (
    <PreferencesProvider initialPreferences={initialPreferences}>
      <AppShell profile={profile} platformContext={platformContext}>
        {children}
      </AppShell>
    </PreferencesProvider>
  );
}
