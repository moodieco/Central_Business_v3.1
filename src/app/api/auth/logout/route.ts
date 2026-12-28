import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getPool } from "@/lib/db/pool";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/jwt";

export async function POST(request: Request) {
  // Revoke all outstanding session tokens for this user by bumping session_version.
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const payload = await verifySessionToken(token);
    if (payload?.sub) {
      await getPool().query(
        `UPDATE public.profiles SET session_version = session_version + 1, updated_at = now() WHERE id = $1`,
        [payload.sub]
      );
    }
  } catch (err) {
    console.error("[auth/logout] failed to bump session_version:", err);
  }

  const forwardedProto = request.headers.get("x-forwarded-proto");
  const origin = request.headers.get("origin") ?? "";
  const isHttps =
    forwardedProto === "https" ||
    request.url.startsWith("https://") ||
    origin.startsWith("https://");

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 0,
  });
  return response;
}
