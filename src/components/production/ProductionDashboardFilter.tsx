"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { CollapsibleFilterPanel } from "@/components/kit/collapsible-filter";
import { DateInputDDMMYY } from "@/components/kit/confirm-dialog";
import { usePreferences } from "@/components/providers/PreferencesProvider";

export function ProductionDashboardHeaderActions() {
  const { tx } = usePreferences();
  return (
    <div className="flex flex-wrap gap-2">
      <Link
        href="/production/orders"
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        {tx("Order Produksi", "Production Orders")}
      </Link>
      <Link
        href="/production/orders"
        className={buttonVariants({ size: "sm" })}
      >
        {tx("Kelola PO & Surat Jalan", "Manage PO & Delivery Notes")}
      </Link>
    </div>
  );
}

export function ProductionDashboardFilter({
  start,
  end,
  vendorId,
  vendors,
}: {
  start: string;
  end: string;
  vendorId: string;
  vendors: Array<{ id: string; name: string }>;
}) {
  const { tx } = usePreferences();
  const activeCount = [start, end, vendorId].filter(Boolean).length;

  return (
    <CollapsibleFilterPanel activeCount={activeCount} label={tx("Filter", "Filters")}>
      <form
        method="GET"
        className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-end gap-3"
      >
        <div className="min-w-0 sm:w-44">
          <label className="block text-xs font-medium text-muted-foreground mb-1">
            {tx("Dari Tanggal", "Start Date")}
          </label>
          <DateInputDDMMYY name="start" defaultValue={start} className="w-full h-10" />
        </div>
        <div className="min-w-0 sm:w-44">
          <label className="block text-xs font-medium text-muted-foreground mb-1">
            {tx("Sampai Tanggal", "End Date")}
          </label>
          <DateInputDDMMYY name="end" defaultValue={end} className="w-full h-10" />
        </div>
        <div className="col-span-2 sm:w-56 min-w-0">
          <label className="block text-xs font-medium text-muted-foreground mb-1">
            {tx("Vendor", "Vendor")}
          </label>
          <select
            name="vendor_id"
            defaultValue={vendorId}
            className="w-full h-10 rounded-xl px-3 text-sm"
          >
            <option value="">{tx("Semua Vendor", "All Vendors")}</option>
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </div>
        <div className="col-span-2 sm:col-span-1 flex items-center gap-2">
          <button
            type="submit"
            className={`${buttonVariants({ variant: "default", size: "default" })} flex-1 sm:flex-none h-10`}
          >
            {tx("Terapkan", "Apply")}
          </button>
          {activeCount > 0 && (
            <Link
              href="/production"
              className={`${buttonVariants({ variant: "outline", size: "default" })} h-10`}
            >
              {tx("Reset", "Reset")}
            </Link>
          )}
        </div>
      </form>
    </CollapsibleFilterPanel>
  );
}
