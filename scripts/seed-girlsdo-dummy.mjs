// Seed data dummy Girlsdo (produk jadi, stok kain, vendor) ke database CBOS.
// Idempotent: aman dijalankan ulang.
import crypto from "node:crypto";
import { openScriptDb } from "./_local-db.mjs";

function deterministicUuid(seed) {
  const hash = crypto.createHash("sha256").update(`cbos-girlsdo:${seed}`).digest("hex");
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    "4" + hash.slice(13, 16),
    "8" + hash.slice(17, 20),
    hash.slice(20, 32),
  ].join("-");
}

const COLOR_CODE = {
  Ivory: "IVO",
  Black: "BLK",
  Coffee: "COF",
  Beige: "BEG",
  Mocca: "MOC",
  Cream: "CRM",
  Grey: "GRY",
  Maroon: "MAR",
};

// Produk & stok per SKU (PCS) — Girlsdo dummy data
const PRODUCTS = [
  {
    code: "GDO-001",
    prefix: "LAV",
    name: "Lavie Pants Highwaist Culotte Palazzo",
    category: "Pants",
    sizes: ["M", "L", "XL", "XXL"],
    stocks: {
      Ivory: [18, 22, 15, 8],
      Black: [25, 30, 20, 12],
      Coffee: [14, 18, 12, 7],
      Beige: [12, 16, 10, 6],
    },
  },
  {
    code: "GDO-002",
    prefix: "IVY",
    name: "Ivy Highwaist Pants Side Pleated",
    category: "Pants",
    sizes: ["M", "L", "XL", "XXL"],
    stocks: {
      Ivory: [12, 16, 10, 6],
      Coffee: [15, 20, 13, 7],
      Beige: [10, 14, 9, 5],
      Black: [22, 28, 18, 10],
    },
  },
  {
    code: "GDO-003",
    prefix: "WLP",
    name: "Wide Leg Pants",
    category: "Pants",
    sizes: ["M", "L", "XL", "XXL"],
    stocks: {
      Black: [20, 25, 18, 10],
      Mocca: [14, 18, 12, 7],
      Cream: [12, 16, 10, 6],
      Grey: [10, 14, 9, 5],
    },
  },
  {
    code: "GDO-004",
    prefix: "CBP",
    name: "Cloudy Barrel Pants",
    category: "Pants",
    sizes: ["All Size"],
    stocks: {
      Ivory: [18],
      Black: [25],
      Coffee: [15],
      Beige: [12],
    },
  },
  {
    code: "GDO-005",
    prefix: "EHC",
    name: "Emily High Collar Top",
    category: "Top",
    sizes: ["M", "L"],
    stocks: {
      Black: [20, 25],
      Coffee: [12, 16],
      Ivory: [10, 14],
    },
  },
  {
    code: "GDO-006",
    prefix: "ROB",
    name: "Rebecca Outer Basic Crop",
    category: "Outer",
    sizes: ["M", "L"],
    stocks: {
      Black: [20, 25],
      Coffee: [12, 16],
      Grey: [10, 14],
      Ivory: [12, 15],
      Maroon: [8, 12],
    },
  },
  {
    code: "GDO-007",
    prefix: "LFP",
    name: "Lucy Flare Pants",
    category: "Pants",
    sizes: ["M", "L", "XL"],
    stocks: {
      Ivory: [12, 16, 10],
      Black: [20, 25, 15],
      Coffee: [14, 18, 12],
      Beige: [10, 14, 9],
    },
  },
];

// Persediaan kain (ROLL)
const FABRICS = [
  ["Cotton Semi Wool", "Semi Wool / Cotton Blend", "Ivory", 12],
  ["Cotton Semi Wool", "Semi Wool / Cotton Blend", "Black", 15],
  ["Cotton Semi Wool", "Semi Wool / Cotton Blend", "Coffee", 10],
  ["Cotton Semi Wool", "Semi Wool / Cotton Blend", "Beige", 8],
  ["Semiwool Ferrari", "Semi Wool Ferrari", "Ivory", 10],
  ["Semiwool Ferrari", "Semi Wool Ferrari", "Coffee", 8],
  ["Semiwool Ferrari", "Semi Wool Ferrari", "Beige", 9],
  ["Semiwool Ferrari", "Semi Wool Ferrari", "Black", 12],
  ["Cotton Twill Grade A1", "Cotton Twill", "Black", 15],
  ["Cotton Twill Grade A1", "Cotton Twill", "Mocca", 10],
  ["Cotton Twill Grade A1", "Cotton Twill", "Cream", 12],
  ["Cotton Twill Grade A1", "Cotton Twill", "Grey", 8],
  ["Woll Blend Grade A", "Wool Blend", "Ivory", 10],
  ["Woll Blend Grade A", "Wool Blend", "Black", 12],
  ["Woll Blend Grade A", "Wool Blend", "Coffee", 9],
  ["Woll Blend Grade A", "Wool Blend", "Beige", 8],
  ["Semiwool", "Semi Wool", "Black", 10],
  ["Semiwool", "Semi Wool", "Coffee", 8],
  ["Semiwool", "Semi Wool", "Ivory", 9],
  ["Woll Blend", "Wool Blend", "Black", 12],
  ["Woll Blend", "Wool Blend", "Coffee", 10],
  ["Woll Blend", "Wool Blend", "Grey", 8],
  ["Woll Blend", "Wool Blend", "Ivory", 10],
  ["Woll Blend", "Wool Blend", "Maroon", 7],
  ["Woll Blend", "Wool Blend", "Beige", 9],
];

const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=Kabupaten+Pekalongan+Jawa+Tengah";

// Vendor (Kab. Pekalongan)
const VENDORS = [
  ["FAB-001", "Pekalongan Textile Supply", "fabric", "Supplier Kain"],
  ["FAB-002", "Prima Fabric Center", "fabric", "Supplier Kain"],
  ["FAB-003", "Artha Textile Wholesale", "fabric", "Supplier Kain"],
  ["CUT-001", "Garuda Cutting Workshop", "cutter", "Jasa Potong"],
  ["CUT-002", "Mitra Potong Apparel", "cutter", "Jasa Potong"],
  ["CUT-003", "Sentra Cutting Garment", "cutter", "Jasa Potong"],
  ["SEW-001", "Bintang Apparel Production", "production", "Jasa Jahit"],
  ["SEW-002", "Citra Garment Workshop", "production", "Jasa Jahit"],
  ["SEW-003", "Mandiri Sewing House", "production", "Jasa Jahit"],
];

async function main() {
  const db = await openScriptDb();
  console.log(`Target database: ${db.label}`);

  try {
    const orgRes = await db.query(
      `SELECT id FROM public.organizations WHERE is_active = true ORDER BY created_at LIMIT 1`
    );
    const orgId = orgRes.rows[0]?.id;
    if (!orgId) throw new Error("Organization tidak ditemukan");

    const ownerRes = await db.query(
      `SELECT p.id FROM public.profiles p
       JOIN auth.users u ON u.id = p.id
       WHERE u.email = 'owner@local.cbos' LIMIT 1`
    );
    const actorId =
      ownerRes.rows[0]?.id ??
      (await db.query(`SELECT id FROM public.profiles ORDER BY created_at LIMIT 1`)).rows[0]?.id ??
      null;

    // ---------- 1. Produk, varian, saldo ----------
    const stockInItems = [];
    let variantCount = 0;

    for (const pd of PRODUCTS) {
      const prodId = deterministicUuid(`prod:${pd.code}`);
      await db.query(
        `INSERT INTO public.products (id, organization_id, product_code, name, category, description, is_active, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,true,$7)
         ON CONFLICT (product_code) DO UPDATE SET
           name = EXCLUDED.name, category = EXCLUDED.category,
           description = EXCLUDED.description, is_active = true, updated_at = now()`,
        [
          prodId,
          orgId,
          pd.code,
          pd.name,
          pd.category,
          `Koleksi Girlsdo (data dummy)`,
          actorId,
        ]
      );

      const prodRow = (
        await db.query(`SELECT id FROM public.products WHERE product_code = $1`, [pd.code])
      ).rows[0];

      for (const [color, qtys] of Object.entries(pd.stocks)) {
        qtys.forEach((qty, idx) => {
          const size = pd.sizes[idx];
          const sizeCode = size === "All Size" ? "ALL" : size.toUpperCase();
          const sku = `${pd.code}-${pd.prefix}-${COLOR_CODE[color]}-${sizeCode}`;
          const varId = deterministicUuid(`var:${sku}`);
          variantCount += 1;
          stockInItems.push({ sku, varId, qty, color, size });
        });
      }
      pd.productId = prodRow.id;
    }

    for (const item of stockInItems) {
      const pd = PRODUCTS.find((p) => item.sku.startsWith(p.code));
      await db.query(
        `INSERT INTO public.product_variants (id, product_id, sku, color, size, min_stock_threshold, is_active)
         VALUES ($1,$2,$3,$4,$5,10,true)
         ON CONFLICT (sku) DO UPDATE SET
           color = EXCLUDED.color, size = EXCLUDED.size, is_active = true, updated_at = now()`,
        [item.varId, pd.productId, item.sku, item.color, item.size]
      );
      const varRow = (
        await db.query(`SELECT id FROM public.product_variants WHERE sku = $1`, [item.sku])
      ).rows[0];
      item.actualVariantId = varRow.id;

      await db.query(
        `INSERT INTO public.inventory_balances (variant_id, available_qty, finishing_qty)
         VALUES ($1, 0, 0)
         ON CONFLICT (variant_id) DO NOTHING`,
        [varRow.id]
      );
    }

    // Stock In (opening stock) via RPC agar mutasi & saldo tercatat resmi
    const refNo = "IN-GDO-OPENING-001";
    const existingStockIn = await db.query(
      `SELECT id FROM public.stock_in_transactions WHERE reference_no = $1`,
      [refNo]
    );
    if (existingStockIn.rows.length === 0) {
      const payload = stockInItems.map((i) => ({
        variant_id: i.actualVariantId,
        quantity: i.qty,
      }));
      const res = await db.query(
        `SELECT public.process_stock_in($1, $2, $3, $4, $5::jsonb) AS result`,
        [
          refNo,
          "Saldo Awal (Opening Stock)",
          "Stok awal produk jadi Girlsdo (data dummy) — bukan hasil produksi",
          actorId,
          JSON.stringify(payload),
        ]
      );
      console.log("Stock In opening stock dibuat:", JSON.stringify(res.rows[0]?.result));
    } else {
      console.log(`Stock In ${refNo} sudah ada — dilewati (idempotent)`);
    }

    // ---------- 2. Kain (fabric_items + fabric_balances + movement) ----------
    for (let i = 0; i < FABRICS.length; i += 1) {
      const [name, fabricType, color, stock] = FABRICS[i];
      const code = `FAB-${String(i + 1).padStart(3, "0")}`;
      const fabricId = deterministicUuid(`fabric:${code}`);
      await db.query(
        `INSERT INTO public.fabric_items (id, organization_id, fabric_code, name, fabric_type, color, unit, min_stock_threshold, is_active, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,'roll',0,true,$7)
         ON CONFLICT (organization_id, fabric_code) DO UPDATE SET
           name = EXCLUDED.name, fabric_type = EXCLUDED.fabric_type,
           color = EXCLUDED.color, unit = 'roll', is_active = true, updated_at = now()`,
        [fabricId, orgId, code, name, fabricType, color, actorId]
      );
      const fabRow = (
        await db.query(
          `SELECT id FROM public.fabric_items WHERE organization_id = $1 AND fabric_code = $2`,
          [orgId, code]
        )
      ).rows[0];

      await db.query(
        `INSERT INTO public.fabric_balances (fabric_id, organization_id, available_qty, reserved_qty, in_vendor_qty, consumed_qty, waste_qty)
         VALUES ($1,$2,$3,0,0,0,0)
         ON CONFLICT (fabric_id) DO UPDATE SET available_qty = EXCLUDED.available_qty, updated_at = now()`,
        [fabRow.id, orgId, stock]
      );

      const movCode = `FM-GDO-OPEN-${String(i + 1).padStart(3, "0")}`;
      await db.query(
        `INSERT INTO public.fabric_movements (organization_id, movement_code, fabric_id, movement_type, qty_delta, bucket_from, bucket_to, reference_type, notes, created_by)
         VALUES ($1,$2,$3,'ADJUSTMENT',$4,'ADJUSTMENT','AVAILABLE','opening_stock','Saldo awal persediaan kain (data dummy)',$5)
         ON CONFLICT (movement_code) DO NOTHING`,
        [orgId, movCode, fabRow.id, stock, actorId]
      );
    }

    // ---------- 3. Vendor ----------
    for (const [code, name, category, workType] of VENDORS) {
      const vendorId = deterministicUuid(`vendor:${code}`);
      await db.query(
        `INSERT INTO public.production_vendors
           (id, organization_id, vendor_code, name, address, work_type, vendor_category, sewing_rate, maps_url, notes, is_active, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,0,$8,'Data dummy',true,$9)
         ON CONFLICT (organization_id, vendor_code) DO UPDATE SET
           name = EXCLUDED.name, address = EXCLUDED.address, work_type = EXCLUDED.work_type,
           vendor_category = EXCLUDED.vendor_category, maps_url = EXCLUDED.maps_url,
           notes = EXCLUDED.notes, is_active = true, updated_at = now()`,
        [
          vendorId,
          orgId,
          code,
          name,
          "Kabupaten Pekalongan, Jawa Tengah",
          workType,
          category,
          MAPS_URL,
          actorId,
        ]
      );
    }

    // ---------- Verifikasi ----------
    const totals = await db.query(`
      SELECT
        (SELECT count(*)::int FROM public.products WHERE product_code LIKE 'GDO-%') AS products,
        (SELECT count(*)::int FROM public.product_variants WHERE sku LIKE 'GDO-%') AS skus,
        (SELECT COALESCE(sum(ib.available_qty),0)::int FROM public.inventory_balances ib JOIN public.product_variants pv ON pv.id = ib.variant_id WHERE pv.sku LIKE 'GDO-%') AS product_stock,
        (SELECT COALESCE(sum(available_qty),0)::int FROM public.fabric_balances fb JOIN public.fabric_items fi ON fi.id = fb.fabric_id WHERE fi.organization_id = $1) AS fabric_stock,
        (SELECT count(*)::int FROM public.production_vendors WHERE organization_id = $1) AS vendors
    `, [orgId]);
    console.log("Verifikasi:", JSON.stringify(totals.rows[0]));
    console.log("Seed data dummy Girlsdo selesai.");
  } finally {
    await db.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
