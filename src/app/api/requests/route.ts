import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/db/server";
import { getUserPlatformContext } from "@/lib/core/context";

const createRequestSchema = z.union([
  z.object({
    items: z
      .array(
        z.object({
          variant_id: z.string().uuid(),
          quantity: z.coerce.number().int().min(1),
        })
      )
      .min(1),
    purpose: z.string().trim().min(2).max(80),
    notes: z.string().trim().max(300).optional().nullable(),
  }),
  z.object({
    variant_id: z.string().uuid(),
    quantity: z.coerce.number().int().min(1),
    purpose: z.string().trim().min(2).max(80),
    notes: z.string().trim().max(300).optional().nullable(),
  }),
]);

const updateStatusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["approved", "completed", "rejected"]),
});

export async function GET() {
  const ctx = await getUserPlatformContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.permissions.includes("inventory:read") && !ctx.permissions.includes("requests:create")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const orgId = ctx.profile.organization_id;
  if (!orgId) {
    return NextResponse.json({ requests: [] });
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("marketing_requests")
    .select(
      `
      *,
      product_variants ( sku, color, size, products ( name ) ),
      requester:profiles!marketing_requests_requested_by_fkey ( full_name )
    `
    )
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ requests: data ?? [] });
}

export async function POST(request: Request) {
  const ctx = await getUserPlatformContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.permissions.includes("requests:create")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const profile = ctx.profile;
  const orgId = profile.organization_id;
  if (!orgId) {
    return NextResponse.json({ error: "Organization tidak ditemukan" }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Data request tidak valid" }, { status: 400 });
  }

  const itemList: Array<{ variant_id: string; quantity: number }> =
    "items" in parsed.data
      ? parsed.data.items
      : [{ variant_id: parsed.data.variant_id, quantity: parsed.data.quantity }];

  const supabase = createAdminClient();

  // Verify every requested variant belongs to the caller's organization.
  const { data: orgProducts } = await supabase
    .from("products")
    .select("id")
    .eq("organization_id", orgId);
  const orgProductIds = new Set((orgProducts ?? []).map((p: { id: string }) => p.id));
  const variantIds = Array.from(new Set(itemList.map((i) => i.variant_id)));
  const { data: variantRows } = await supabase
    .from("product_variants")
    .select("id, sku, product_id")
    .in("id", variantIds);
  const variantOrgMap = new Map(
    (variantRows ?? []).map((v) => [v.id as string, orgProductIds.has(v.product_id as string)])
  );
  const invalidSkus = variantIds
    .filter((vid) => !variantOrgMap.get(vid))
    .map((vid) => (variantRows ?? []).find((v) => v.id === vid)?.sku ?? vid);
  if (invalidSkus.length > 0) {
    return NextResponse.json(
      { error: `SKU berikut tidak ditemukan pada organisasi Anda: ${invalidSkus.join(", ")}` },
      { status: 400 }
    );
  }

  const created = [];
  for (const item of itemList) {
    const reqCode = `MR-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random()
      .toString(36)
      .substring(2, 6)
      .toUpperCase()}`;

    const { data, error } = await supabase
      .from("marketing_requests")
      .insert({
        request_code: reqCode,
        variant_id: item.variant_id,
        quantity: item.quantity,
        purpose: parsed.data.purpose,
        notes: parsed.data.notes || null,
        requested_by: profile.id,
        organization_id: orgId,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    created.push(data);
  }

  return NextResponse.json({ request: created[0], requests: created }, { status: 201 });
}

export async function PATCH(request: Request) {
  const ctx = await getUserPlatformContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const profile = ctx.profile;
  const canProcess =
    ["owner", "super_manager", "super_admin", "admin", "manager_warehouse", "staff_warehouse", "warehouse"].includes(profile.role) ||
    ctx.permissions.includes("outbound:scan") ||
    ctx.permissions.includes("stock_in:create");
  if (!canProcess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Payload tidak valid" }, { status: 400 });
  }

  const orgId = profile.organization_id;
  if (!orgId) {
    return NextResponse.json({ error: "Organization tidak ditemukan" }, { status: 400 });
  }

  const supabase = createAdminClient();

  // Verify the request row belongs to the caller's organization before updating.
  const { data: existingRequest } = await supabase
    .from("marketing_requests")
    .select("id")
    .eq("id", parsed.data.id)
    .eq("organization_id", orgId)
    .maybeSingle();
  if (!existingRequest) {
    return NextResponse.json({ error: "Request tidak ditemukan" }, { status: 404 });
  }

  const { data, error } = await supabase
    .from("marketing_requests")
    .update({
      status: parsed.data.status,
      approved_by: profile.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.id)
    .eq("organization_id", orgId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ request: data });
}
