import { createAdminClient } from "@/lib/db/server";
import { requireAppAccess } from "@/lib/core/context";
import { ReceivablesPayablesManager } from "@/components/finance/ReceivablesPayablesManager";

export default async function ReceivablesPage() {
  const ctx = await requireAppAccess("finance", "finance:read");
  const orgId = ctx.profile.organization_id;
  const canWrite = ctx.permissions.includes("finance:write");

  if (!orgId) {
    return (
      <ReceivablesPayablesManager
        mode="ar"
        items={[]}
        accounts={[]}
        canWrite={canWrite}
        migrationReady
      />
    );
  }

  const admin = createAdminClient();

  const [arRes, accRes, profRes] = await Promise.all([
    admin
      .from("accounts_receivable")
      .select("*, ar_payments(*)")
      .eq("organization_id", orgId)
      .order("due_date", { ascending: true }),
    admin
      .from("finance_accounts")
      .select("id, name, current_balance")
      .eq("organization_id", orgId)
      .eq("is_active", true)
      .order("code"),
    admin.from("profiles").select("id, full_name").eq("organization_id", orgId),
  ]);

  const profMap = new Map((profRes.data ?? []).map((p) => [p.id, p.full_name]));

  const items = (arRes.data ?? []).map((r) => ({
    id: r.id,
    code: r.invoice_code,
    party_name: r.customer_name,
    user_name: (r.created_by ? profMap.get(r.created_by) : null) ?? "System",
    issue_date: r.issue_date,
    due_date: r.due_date,
    total_amount: r.total_amount,
    paid_amount: r.paid_amount,
    status: r.status,
    notes: r.notes,
    payments: r.ar_payments ?? [],
  }));

  return (
    <ReceivablesPayablesManager
      mode="ar"
      items={items}
      accounts={accRes.error ? [] : accRes.data ?? []}
      canWrite={canWrite}
      migrationReady={!arRes.error}
    />
  );
}
