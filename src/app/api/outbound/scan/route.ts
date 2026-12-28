import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/db/server";
import { getUserPlatformContext } from "@/lib/core/context";

const scanSchema = z.object({
  event_id: z.string().uuid(),
  session_id: z.string().uuid(),
  sku: z.string().trim().min(1).max(64),
  scanned_at: z.string().datetime(),
  device_info: z.string().max(200).optional().nullable(),
});

export async function POST(request: Request) {
  const [ctx, body] = await Promise.all([
    getUserPlatformContext(),
    request.json().catch(() => null),
  ]);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.permissions.includes("outbound:scan")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = scanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Payload scan tidak valid", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const orgId = ctx.profile.organization_id;
  if (!orgId) {
    return NextResponse.json({ error: "Organization tidak ditemukan" }, { status: 400 });
  }

  const admin = createAdminClient();

  // Verify the scan session exists in the caller's org, is active, and belongs to
  // the caller (scan/undo are restricted to the session owner).
  const { data: session } = await admin
    .from("outbound_sessions")
    .select("id, user_id, status, organization_id")
    .eq("id", parsed.data.session_id)
    .eq("organization_id", orgId)
    .maybeSingle();
  if (!session || session.user_id !== ctx.profile.id) {
    return NextResponse.json({ error: "Sesi outbound tidak ditemukan" }, { status: 404 });
  }
  if (session.status !== "active") {
    return NextResponse.json(
      { error: "Sesi outbound tidak aktif" },
      { status: 400 }
    );
  }

  const { data, error } = await admin.rpc("process_outbound_scan", {
    p_event_id: parsed.data.event_id,
    p_session_id: parsed.data.session_id,
    p_sku: parsed.data.sku,
    p_user_id: ctx.profile.id,
    p_scanned_at: parsed.data.scanned_at,
    p_device_info: parsed.data.device_info ?? null,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
