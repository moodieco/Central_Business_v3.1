import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/db/server";
import { getUserPlatformContext } from "@/lib/core/context";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await getUserPlatformContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.permissions.includes("outbound:scan")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const orgId = ctx.profile.organization_id;
  if (!orgId) {
    return NextResponse.json({ error: "Organization tidak ditemukan" }, { status: 400 });
  }

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Session ID tidak valid" }, { status: 400 });
  }

  const admin = createAdminClient();

  // Verify the session belongs to the caller's organization.
  const { data: existing } = await admin
    .from("outbound_sessions")
    .select("id, user_id, organization_id, status")
    .eq("id", id)
    .eq("organization_id", orgId)
    .maybeSingle();
  if (!existing) {
    return NextResponse.json({ error: "Sesi tidak ditemukan" }, { status: 404 });
  }

  // Non-privileged users may only close their own sessions.
  const isPrivileged =
    ctx.permissions.includes("users:manage") ||
    ctx.permissions.includes("roles:manage") ||
    ctx.permissions.includes("org:manage");
  if (!isPrivileged && existing.user_id !== ctx.profile.id) {
    return NextResponse.json({ error: "Sesi tidak ditemukan" }, { status: 404 });
  }

  const { data, error } = await admin
    .from("outbound_sessions")
    .update({
      status: "completed",
      closed_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("organization_id", orgId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ session: data });
}
