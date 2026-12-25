"use client";

import { useState } from "react";
import { Boxes, Loader2 } from "lucide-react";
import { GlassAmbientBackdrop } from "@/components/layout/GlassAmbientBackdrop";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(json.error ?? "Email atau password salah. Silakan coba lagi.");
        return;
      }

      window.location.assign("/apps");
    } catch {
      setError("Terjadi kesalahan koneksi ke server database.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-10 overflow-hidden">
      <GlassAmbientBackdrop />

      <div className="glass-card glass-enter w-full max-w-md rounded-[28px] p-8 sm:p-9">
        <div className="flex items-center gap-3.5 mb-7 glass-enter glass-stagger-1">
          <div className="h-12 w-12 rounded-2xl bg-primary text-primary-foreground neu-btn-primary flex items-center justify-center shrink-0">
            <Boxes className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-heading text-xl font-bold tracking-tight text-foreground">
              Central Business OS
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Masuk ke platform operasional terintegrasi
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="glass-pop-in rounded-xl bg-destructive/15 border border-destructive/30 backdrop-blur-sm px-3.5 py-2.5 text-sm font-medium text-destructive">
              {error}
            </div>
          )}

          <div className="glass-enter glass-stagger-2">
            <label
              htmlFor="email"
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@perusahaan.com"
              className="glass-input w-full rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/80 outline-none"
            />
          </div>

          <div className="glass-enter glass-stagger-3">
            <label
              htmlFor="password"
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="glass-input w-full rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/80 outline-none"
            />
          </div>

          <div className="pt-1 glass-enter glass-stagger-4">
            <button
              type="submit"
              disabled={loading}
              className="neu-btn-primary w-full flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground py-3 text-sm font-semibold disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? "Memproses..." : "Masuk"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
