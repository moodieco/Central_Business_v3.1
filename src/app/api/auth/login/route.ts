import { NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db/pool";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/jwt";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// Simple in-process failed-login throttling (per IP+email and per IP).
// Suitable for single-node deployment; swap for Redis/DB if scaled horizontally.
const MAX_FAILURES_PER_ACCOUNT = 5;
const MAX_FAILURES_PER_IP = 20;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

type AttemptState = { count: number; firstAt: number; lockedUntil: number };
const accountAttempts = new Map<string, AttemptState>();
const ipAttempts = new Map<string, AttemptState>();

function getClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || request.headers.get("x-real-ip")?.trim() || "local";
}

function checkLock(map: Map<string, AttemptState>, key: string, max: number, now: number): number {
  const st = map.get(key);
  if (!st) return 0;
  if (st.lockedUntil > now) return Math.ceil((st.lockedUntil - now) / 1000);
  if (now - st.firstAt > LOCKOUT_WINDOW_MS) {
    map.delete(key);
    return 0;
  }
  return 0;
}

function registerFailure(map: Map<string, AttemptState>, key: string, max: number, now: number) {
  const st = map.get(key);
  if (!st || now - st.firstAt > LOCKOUT_WINDOW_MS) {
    map.set(key, { count: 1, firstAt: now, lockedUntil: 0 });
    return;
  }
  st.count += 1;
  if (st.count >= max) {
    st.lockedUntil = now + LOCKOUT_WINDOW_MS;
  }
}

function clearAttempts(map: Map<string, AttemptState>, key: string) {
  map.delete(key);
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Email dan password wajib diisi." },
      { status: 400 }
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const ip = getClientIp(request);
  const now = Date.now();
  const accountKey = `${ip}|${email}`;

  const lockedAccount = checkLock(accountAttempts, accountKey, MAX_FAILURES_PER_ACCOUNT, now);
  const lockedIp = checkLock(ipAttempts, ip, MAX_FAILURES_PER_IP, now);
  const retryAfter = Math.max(lockedAccount, lockedIp);
  if (retryAfter > 0) {
    return NextResponse.json(
      { error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${retryAfter} detik.` },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  try {
    const pool = getPool();
    const { rows } = await pool.query<{
      id: string;
      email: string;
      raw_user_meta_data: Record<string, unknown> | null;
    }>(`SELECT id, email, raw_user_meta_data FROM auth.authenticate_user($1, $2)`, [
      parsed.data.email.trim(),
      parsed.data.password,
    ]);

    const authUser = rows[0];
    if (!authUser) {
      registerFailure(accountAttempts, accountKey, MAX_FAILURES_PER_ACCOUNT, now);
      registerFailure(ipAttempts, ip, MAX_FAILURES_PER_IP, now);
      return NextResponse.json(
        { error: "Email atau password salah. Silakan coba lagi." },
        { status: 401 }
      );
    }

    const profRes = await pool.query<{
      role: string;
      is_active: boolean;
      session_version: number | null;
    }>(
      `SELECT role, is_active, session_version FROM public.profiles WHERE id = $1 LIMIT 1`,
      [authUser.id]
    );
    const profile = profRes.rows[0];
    if (!profile || !profile.is_active) {
      registerFailure(accountAttempts, accountKey, MAX_FAILURES_PER_ACCOUNT, now);
      registerFailure(ipAttempts, ip, MAX_FAILURES_PER_IP, now);
      return NextResponse.json(
        { error: "Akun belum aktif atau tidak memiliki profil." },
        { status: 403 }
      );
    }

    clearAttempts(accountAttempts, accountKey);

    const token = await signSessionToken({
      sub: authUser.id,
      email: authUser.email,
      role: profile.role,
      ver: Number(profile.session_version ?? 0),
    });

    const response = NextResponse.json({
      ok: true,
      user: {
        id: authUser.id,
        email: authUser.email,
        role: profile.role,
      },
    });

    const forwardedProto = request.headers.get("x-forwarded-proto");
    const origin = request.headers.get("origin") ?? "";
    const isHttps =
      forwardedProto === "https" ||
      request.url.startsWith("https://") ||
      origin.startsWith("https://");

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      // Always Lax: the app is same-origin; SameSite=None + no CSRF token allowed
      // cross-site state-changing requests.
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    console.error("[auth/login] unexpected error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
