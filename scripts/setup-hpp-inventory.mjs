// Set HPP produk (40–45k), sinkronkan inventory_batches dengan saldo warehouse,
// dan normalisasi performa host live menjadi unit (pcs) bukan nominal penjualan.
// Idempotent: aman dijalankan ulang.
import { openScriptDb } from "./_local-db.mjs";

const HPP_BY_PRODUCT_CODE = {
  "GDO-001": 45000, // Lavie Pants Highwaist Culotte Palazzo
  "GDO-002": 44000, // Ivy Highwaist Pants Side Pleated
  "GDO-003": 43000, // Wide Leg Pants
  "GDO-004": 42000, // Cloudy Barrel Pants
  "GDO-005": 40000, // Emily High Collar Top
  "GDO-006": 41000, // Rebecca Outer Basic Crop
  "GDO-007": 42500, // Lucy Flare Pants
};

const EFFECTIVE_DATE = "2026-12-28";
const REASON = "Penetapan HPP produk (data dummy 40–45k)";

async function main() {
  const db = await openScriptDb();
  console.log(`Target database: ${db.label}`);
  try {
    const orgId = (
      await db.query(`SELECT id FROM public.organizations WHERE is_active = true ORDER BY created_at LIMIT 1`)
    ).rows[0]?.id;
    if (!orgId) throw new Error("Organization tidak ditemukan");

    const actorId =
      (
        await db.query(
          `SELECT p.id FROM public.profiles p JOIN auth.users u ON u.id = p.id
           WHERE u.email = 'owner@local.cbos' LIMIT 1`
        )
      ).rows[0]?.id ?? null;

    // 1. HPP per produk
    const products = (
      await db.query(`SELECT id, product_code, name FROM public.products WHERE organization_id = $1 ORDER BY product_code`, [orgId])
    ).rows;

    for (const prod of products) {
      const target = HPP_BY_PRODUCT_CODE[prod.product_code];
      if (!target) continue;

      const cur = (
        await db.query(
          `SELECT id, version_no, unit_cost FROM public.hpp_versions
           WHERE organization_id = $1 AND product_id = $2 AND is_current = true AND approval_status = 'approved'
           ORDER BY version_no DESC LIMIT 1`,
          [orgId, prod.id]
        )
      ).rows[0];

      if (cur && Number(cur.unit_cost) === target) {
        console.log(`[SKIP] HPP ${prod.product_code} sudah ${target}`);
        continue;
      }

      await db.query(
        `UPDATE public.hpp_versions SET is_current = false WHERE organization_id = $1 AND product_id = $2 AND is_current = true`,
        [orgId, prod.id]
      );
      const maxV = (
        await db.query(
          `SELECT COALESCE(MAX(version_no), 0)::int AS v FROM public.hpp_versions WHERE organization_id = $1 AND product_id = $2`,
          [orgId, prod.id]
        )
      ).rows[0].v;

      await db.query(
        `INSERT INTO public.hpp_versions
           (organization_id, product_id, variant_id, version_no, cost_type, unit_cost, cost_components,
            effective_date, change_reason, approval_status, is_current, created_by, approved_by, approved_at)
         VALUES ($1,$2,NULL,$3,'standard_hpp',$4,'{}'::jsonb,$5,$6,'approved',true,$7,$7,now())`,
        [orgId, prod.id, Number(maxV) + 1, target, EFFECTIVE_DATE, REASON, actorId]
      );
      console.log(`[SET ] HPP ${prod.product_code} ${prod.name} = ${target}`);
    }

    // 2. Sinkronkan inventory_batches dengan saldo warehouse (semua stock ter-valuasi)
    const variants = (
      await db.query(
        `SELECT pv.id AS variant_id, pv.sku, p.id AS product_id, p.product_code,
                COALESCE(ib.available_qty, 0)::int AS available_qty
         FROM public.product_variants pv
         JOIN public.products p ON p.id = pv.product_id
         LEFT JOIN public.inventory_balances ib ON ib.variant_id = pv.id
         WHERE p.organization_id = $1 AND pv.is_active = true
         ORDER BY p.product_code, pv.sku`,
        [orgId]
      )
    ).rows;

    const hppVersionByProduct = new Map(
      (
        await db.query(
          `SELECT DISTINCT ON (product_id) product_id, id, unit_cost
           FROM public.hpp_versions
           WHERE organization_id = $1 AND is_current = true
           ORDER BY product_id, version_no DESC`,
          [orgId]
        )
      ).rows.map((r) => [r.product_id, r])
    );

    let openingCreated = 0;
    let batchesRepriced = 0;

    for (const v of variants) {
      const hpp = hppVersionByProduct.get(v.product_id);
      const unitCost = hpp ? Number(hpp.unit_cost) : Number(HPP_BY_PRODUCT_CODE[v.product_code] ?? 0);

      // Reprice existing batches to the product's HPP so valuation is complete
      const upd = await db.query(
        `UPDATE public.inventory_batches
         SET unit_cost = $1, cost_basis = 'standard_hpp', hpp_version_id = COALESCE($2, hpp_version_id)
         WHERE variant_id = $3 AND (unit_cost <> $1 OR hpp_version_id IS NULL)`,
        [unitCost, hpp?.id ?? null, v.variant_id]
      );
      batchesRepriced += upd.rowCount ?? 0;

      const existingQty = (
        await db.query(
          `SELECT COALESCE(SUM(remaining_qty), 0)::int AS qty FROM public.inventory_batches WHERE variant_id = $1`,
          [v.variant_id]
        )
      ).rows[0].qty;

      const diff = Number(v.available_qty) - Number(existingQty);
      if (diff > 0) {
        const code = `OPEN-${v.sku}`;
        const exists = (
          await db.query(`SELECT 1 FROM public.inventory_batches WHERE batch_code = $1`, [code])
        ).rows[0];
        if (!exists) {
          await db.query(
            `INSERT INTO public.inventory_batches
               (organization_id, batch_code, variant_id, source_type, cost_basis, hpp_version_id,
                initial_qty, remaining_qty, unit_cost, received_at, notes, created_by)
             VALUES ($1,$2,$3,'opening_balance','standard_hpp',$4,$5,$5,$6,'2026-12-01T00:00:00+07:00',
                     'Saldo awal persediaan warehouse (data dummy)',$7)`,
            [orgId, code, v.variant_id, hpp?.id ?? null, diff, unitCost, actorId]
          );
          openingCreated += 1;
        }
      }
    }
    console.log(`Batches: ${openingCreated} opening batch dibuat, ${batchesRepriced} baris direprice ke HPP`);

    // 3. Host live performance dinormalisasi ke unit (pcs) — nolkan nominal
    const hostFix = await db.query(
      `UPDATE public.work_sessions ws
       SET sales_amount = 0, updated_at = now()
       FROM public.employees e
       WHERE ws.employee_id = e.id AND e.role_name = 'host_live' AND ws.sales_amount <> 0`
    );
    console.log(`Host live sessions: ${hostFix.rowCount ?? 0} baris sales_amount dinolkan (units_sold dipertahankan)`);

    // 4. Verifikasi
    const val = (
      await db.query(
        `SELECT
           (SELECT COALESCE(SUM(remaining_qty),0)::int FROM public.inventory_batches WHERE organization_id = $1) AS batch_qty,
           (SELECT COALESCE(SUM(available_qty),0)::int FROM public.inventory_balances ib JOIN public.product_variants pv ON pv.id = ib.variant_id JOIN public.products p ON p.id = pv.product_id WHERE p.organization_id = $1) AS balance_qty,
           (SELECT COALESCE(SUM(remaining_qty * unit_cost),0)::bigint FROM public.inventory_batches WHERE organization_id = $1) AS total_value,
           (SELECT count(DISTINCT product_id)::int FROM public.hpp_versions WHERE organization_id = $1 AND is_current = true) AS hpp_products,
           (SELECT COALESCE(SUM(ws.sales_amount),0)::bigint FROM public.work_sessions ws JOIN public.employees e ON e.id = ws.employee_id WHERE e.role_name='host_live') AS host_sales,
           (SELECT COALESCE(SUM(ws.units_sold),0)::int FROM public.work_sessions ws JOIN public.employees e ON e.id = ws.employee_id WHERE e.role_name='host_live') AS host_units`,
        [orgId]
      )
    ).rows[0];
    console.log("Verifikasi:", JSON.stringify(val));
    console.log("Selesai.");
  } finally {
    await db.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
