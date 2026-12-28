import { createAdminClient } from "@/lib/db/server";
import { requireAppAccess } from "@/lib/core/context";
import { FinanceReportsManager } from "@/components/finance/FinanceReportsManager";

export default async function FinanceReportsPage() {
  const ctx = await requireAppAccess("finance", "finance:read");
  const orgId = ctx.profile.organization_id;
  const hasPayrollAccess =
    ctx.accessibleApps.some((a) => a.key === "payroll") ||
    ctx.permissions.includes("finance.payroll.view");
  const canViewSensitive =
    ctx.profile.role === "owner" ||
    ctx.permissions.includes("finance.sensitive.view") ||
    ctx.permissions.includes("finance.prive.manage");

  if (!orgId) {
    return <FinanceReportsManager transactions={[]} batches={[]} hppHistory={[]} />;
  }

  const admin = createAdminClient();

  const [txRes, batchesRes, hppRes] = await Promise.all([
    admin
      .from("finance_transactions")
      .select(
        "transaction_code, transaction_date, type, category, amount, approval_status, attachment_name, is_censored"
      )
      .eq("organization_id", orgId)
      .order("transaction_date", { ascending: false })
      .limit(300),
    admin
      .from("inventory_batches")
      .select("batch_code, source_type, remaining_qty, unit_cost, product_variants ( sku )")
      .eq("organization_id", orgId)
      .order("received_at", { ascending: false })
      .limit(300),
    admin
      .from("hpp_versions")
      .select("version_no, cost_type, unit_cost, effective_date, change_reason, product_variants ( sku )")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(300),
  ]);

  const transactions = (txRes.error ? [] : txRes.data ?? []).map((t) => {
    const isPayroll =
      t.category?.toLowerCase() === "payroll" ||
      t.transaction_code?.startsWith("PAY") ||
      t.attachment_name?.startsWith("payroll_period:");
    const isPriveOrSensitive =
      t.type === "prive" ||
      t.category?.toLowerCase() === "prive" ||
      Boolean((t as { is_censored?: boolean }).is_censored) ||
      Boolean(t.attachment_name?.startsWith("CENSORED:"));
    const masked = (isPayroll && !hasPayrollAccess) || (isPriveOrSensitive && !canViewSensitive);

    return {
      transaction_code: masked ? "Tersensor" : t.transaction_code,
      transaction_date: t.transaction_date,
      type: masked ? "tersensor" : t.type,
      category: masked ? "Tersensor" : t.category,
      amount: masked ? 0 : Number(t.amount),
      approval_status: t.approval_status,
    };
  });

  const batches = (batchesRes.data ?? []).map((b) => {
    const pv = Array.isArray(b.product_variants)
      ? b.product_variants[0]
      : b.product_variants;
    return {
      batch_code: b.batch_code,
      sku: pv?.sku ?? "-",
      source_type: b.source_type,
      remaining_qty: b.remaining_qty,
      unit_cost: b.unit_cost,
    };
  });

  const hppHistory = (hppRes.data ?? []).map((h) => {
    const pv = Array.isArray(h.product_variants)
      ? h.product_variants[0]
      : h.product_variants;
    return {
      sku: pv?.sku ?? "-",
      version_no: h.version_no,
      cost_type: h.cost_type,
      unit_cost: h.unit_cost,
      effective_date: h.effective_date,
      change_reason: h.change_reason,
    };
  });

  return (
    <FinanceReportsManager
      transactions={transactions}
      batches={batchesRes.error ? [] : batches}
      hppHistory={hppRes.error ? [] : hppHistory}
    />
  );
}
