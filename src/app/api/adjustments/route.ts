import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/db/server";
import { getUserPlatformContext } from "@/lib/core/context";

const createAdjustmentSchema = z.union([
  z.object({
    items: z
      .array(
        z.object({
          variant_id: z.string().uuid(),
          physical_qty: z.coerce.number().int().min(0),
        })
      )
      .min(1)
      .max(100),
    reason: z.string().trim().min(2).max(120),
    notes: z.string().trim().max(300).optional().nullable(),
  }),
  z.object({
    variant_id: z.string().uuid(),
    physical_qty: z.coerce.number().int().min(0),
    reason: z.string().trim().min(2).max(120),
    notes: z.string().trim().max(300).optional().nullable(),
  }),
]);

const resolveAdjustmentSchema = z.object({
  id: z.string().uuid(),
  approve: z.boolean(),
});

export async function GET() {
  const ctx = await getUserPlatformContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.permissions.includes("transactions:read")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const orgId = ctx.profile.organization_id;
  if (!orgId) {
    return NextResponse.json({ adjustments: [] });
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("stock_adjustments")
    .select(
      `
      *,
      product_variants ( sku, color, size, products ( name ) ),
      requester:profiles!stock_adjustments_requested_by_fkey ( full_name ),
      approver:profiles!stock_adjustments_approved_by_fkey ( full_name )
    `
    )
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ adjustments: data ?? [] });
}

export async function POST(request: Request) {
  const ctx = await getUserPlatformContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.permissions.includes("transactions:read")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const profile = ctx.profile;
  const orgId = profile.organization_id;
  if (!orgId) {
    return NextResponse.json({ error: "Organization tidak ditemukan" }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createAdjustmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data adjustment tidak valid" },
      { status: 400 }
    );
  }

  const itemList: Array<{ variant_id: string; physical_qty: number }> =
    "items" in parsed.data
      ? parsed.data.items
      : [{ variant_id: parsed.data.variant_id, physical_qty: parsed.data.physical_qty }];

  const supabase = createAdminClient();

  // Verify every target variant belongs to the caller's organization.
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
    const { data: bal } = await supabase
      .from("inventory_balances")
      .select("available_qty")
      .eq("variant_id", item.variant_id)
      .maybeSingle();

    const systemQty = bal?.available_qty ?? 0;
    const delta = item.physical_qty - systemQty;

    const adjCode = `ADJ-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random()
      .toString(36)
      .substring(2, 6)
      .toUpperCase()}`;

    const { data, error } = await supabase
      .from("stock_adjustments")
      .insert({
        adjustment_code: adjCode,
        variant_id: item.variant_id,
        system_qty: systemQty,
        physical_qty: item.physical_qty,
        quantity_delta: delta,
        reason: parsed.data.reason,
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

  return NextResponse.json({ adjustment: created[0], adjustments: created }, { status: 201 });
}

export async function PATCH(request: Request) {
  const ctx = await getUserPlatformContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const profile = ctx.profile;
  const orgId = profile.organization_id;
  // Authorization must be driven by effective RBAC permissions, not raw role strings.
  const canApprove =
    ctx.permissions.includes("users:manage") ||
    ctx.approvalPermissions.includes("users:manage") ||
    ctx.approvalPermissions.includes("transactions:read");
  if (!canApprove) {
    return NextResponse.json(
      { error: "Hanya Owner, Super Manager, Admin, atau Manager Warehouse yang dapat menyetujui adjustment" },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = resolveAdjustmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Payload tidak valid" }, { status: 400 });
  }

  if (!orgId) {
    return NextResponse.json({ error: "Organization tidak ditemukan" }, { status: 400 });
  }

  const supabase = createAdminClient();

  // Verify the adjustment row belongs to the caller's organization before resolving.
  const { data: existingAdjustment } = await supabase
    .from("stock_adjustments")
    .select("id")
    .eq("id", parsed.data.id)
    .eq("organization_id", orgId)
    .maybeSingle();
  if (!existingAdjustment) {
    return NextResponse.json({ error: "Adjustment tidak ditemukan" }, { status: 404 });
  }

  const { data, error } = await supabase.rpc("resolve_stock_adjustment", {
    p_adjustment_id: parsed.data.id,
    p_approver_id: profile.id,
    p_approve: parsed.data.approve,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ result: data });
}
