import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/jwt";

export async function POST(request: Request) {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const origin = request.headers.get("origin") ?? "";
  const isHttps =
    forwardedProto === "https" ||
    request.url.startsWith("https://") ||
    origin.startsWith("https://");

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: isHttps ? "none" : "lax",
    secure: isHttps,
    ...(isHttps ? { partitioned: true } : {}),
    path: "/",
    maxAge: 0,
  });
  return response;
}
