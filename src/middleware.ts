import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/jwt";

// Fully local deployment: only loopback hosts are trusted in addition to the
// request's own Host header.
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

function hostMatches(host: string, pattern: string): boolean {
  const h = host.toLowerCase();
  const base = h.split(":")[0];
  const p = pattern.toLowerCase();
  return base === p || h === p || base === p.split(":")[0];
}

function sanitizeHost(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const first = raw.split(",")[0]?.trim().toLowerCase();
  if (!first) return null;
  // Hostname[:port] only (IPv6 brackets allowed) — reject anything else.
  if (!/^[a-z0-9.\-:\[\]]+$/.test(first)) return null;
  return first;
}

function buildRedirectUrl(request: NextRequest, pathname: string): URL {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  return url;
}

function isSameOriginRequest(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const host = sanitizeHost(request.headers.get("host"));

  if (!origin) {
    // Non-browser clients omit Origin; reject explicit cross-site browser hints.
    if (request.headers.get("sec-fetch-site") === "cross-site") return false;
    return true;
  }

  try {
    const originHost = new URL(origin).host.toLowerCase();
    if (host && originHost === host) return true;
    return LOCAL_HOSTS.some((p) => hostMatches(originHost, p));
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const method = request.method.toUpperCase();
  const isAuthPage = pathname.startsWith("/login");
  const isPublicApi =
    pathname.startsWith("/api/health") ||
    pathname.startsWith("/api/auth/login");

  // CSRF defense for state-changing API calls (cookie-authenticated routes).
  if (
    pathname.startsWith("/api/") &&
    !["GET", "HEAD", "OPTIONS"].includes(method) &&
    !pathname.startsWith("/api/auth/login")
  ) {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
  }

  if (isPublicApi) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session && !isAuthPage) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.redirect(buildRedirectUrl(request, "/login"));
  }

  // NOTE: do not redirect an authenticated-looking /login to /apps here.
  // A token that passes HMAC verification may still be revoked server-side
  // (session_version mismatch after logout/password change); redirecting it
  // back to /apps creates an infinite /login <-> /apps redirect loop.
  // The login page itself is safe to render for any visitor.

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.json|icons/|sounds/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
