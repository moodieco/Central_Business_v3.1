import { createAdminClient } from "@/lib/db/server";
import { requireAppAccess } from "@/lib/core/context";
import { ValuationManager } from "@/components/finance/ValuationManager";

export const dynamic = "force-dynamic";

export default async function ValuationPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const ctx = await requireAppAccess("finance", "finance:read");
  const { tab } = await searchParams;
  const orgId = ctx.profile.organization_id;
  const admin = createAdminClient();

  if (!orgId) {
    return (
      <ValuationManager
        initialTab={tab === "hpp" ? "hpp" : "valuation"}
        products={[]}
        variants={[]}
        batches={[]}
        cogsIssues={[]}
        hppVersions={[]}
        canManage={false}
        migrationReady={false}
      />
    );
  }

  const productsRes = await admin
    .from("products")
    .select("id, product_code, name, category, is_active")
    .eq("organization_id", orgId)
    .eq("is_active", true)
    .order("name");

  const orgProductIds = (productsRes.data ?? []).map((p) => String(p.id));

  const [variantsRes, batchesRes, hppRes] = await Promise.all([
    orgProductIds.length > 0
      ? admin
          .from("product_variants")
          .select("id, product_id, sku, color, size, products ( id, name )")
          .eq("is_active", true)
          .in("product_id", orgProductIds)
          .order("sku")
      : Promise.resolve({ data: [] as Array<Record<string, unknown>>, error: null }),
    admin
      .from("inventory_batches")
      .select("*, product_variants ( id, product_id, sku, color, size, products ( id, name, product_code ) )")
      .eq("organization_id", orgId)
      .order("received_at", { ascending: true })
      .limit(500),
    admin
      .from("hpp_versions")
      .select("id, product_id, variant_id, version_no, unit_cost, effective_date, change_reason, is_current, created_at, product_variants ( product_id )")
      .eq("organization_id", orgId)
      .order("version_no", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(500),
  ]);

  const variants = (variantsRes.data ?? []).map((v) => {
    const prod = Array.isArray(v.products) ? v.products[0] : v.products;
    return {
      id: String(v.id),
      product_id: String(v.product_id),
      sku: String(v.sku),
      color: String(v.color),
      size: String(v.size),
      product_name: (prod as { name?: string } | null)?.name ?? "",
    };
  });

  const variantIds = variants.map((v) => v.id);

  // inventory_cogs_issues has no organization_id column — scope via org variants.
  const cogsRes =
    variantIds.length > 0
      ? await admin
          .from("inventory_cogs_issues")
          .select("*, product_variants ( sku ), inventory_batches ( batch_code )")
          .in("variant_id", variantIds)
          .order("issued_at", { ascending: false })
          .limit(100)
      : { data: [] as Array<Record<string, unknown>>, error: null };

  // Fallback resolve product_id from variant if hpp_versions.product_id isn't backfilled yet
  const hppVersions = (hppRes.error ? [] : hppRes.data ?? []).map((h) => {
    const pv = Array.isArray(h.product_variants) ? h.product_variants[0] : h.product_variants;
    return {
      id: h.id,
      product_id: h.product_id ?? (pv as { product_id?: string } | null)?.product_id ?? null,
      version_no: h.version_no,
      unit_cost: Number(h.unit_cost),
      effective_date: h.effective_date,
      change_reason: h.change_reason,
      is_current: h.is_current,
      created_at: h.created_at,
    };
  });

  return (
    <ValuationManager
      initialTab={tab === "hpp" ? "hpp" : "valuation"}
      products={productsRes.data ?? []}
      variants={variants}
      batches={batchesRes.error ? [] : batchesRes.data ?? []}
      cogsIssues={cogsRes.error ? [] : cogsRes.data ?? []}
      hppVersions={hppVersions}
      canManage={ctx.permissions.includes("hpp:manage") || ctx.permissions.includes("finance:write")}
      migrationReady={!batchesRes.error}
    />
  );
}
