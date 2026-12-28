// Seed 9 karyawan dummy + catatan absensi & performa sesi kerja 1 bulan (Des 2026).
// Idempotent: aman dijalankan ulang.
import crypto from "node:crypto";
import { openScriptDb } from "./_local-db.mjs";

function deterministicUuid(seed) {
  const hash = crypto.createHash("sha256").update(`cbos-employees:${seed}`).digest("hex");
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    "4" + hash.slice(13, 16),
    "8" + hash.slice(17, 20),
    hash.slice(20, 32),
  ].join("-");
}

const EMPLOYEES = [
  { code: "EMP-GDO-001", name: "Alya Putri", division: "Host Live", position: "Senior Live Host", role: "host_live", join: "2026-01-12", phone: "081210010001" },
  { code: "EMP-GDO-002", name: "Nadia Safitri", division: "Host Live", position: "Live Host", role: "host_live", join: "2026-03-02", phone: "081210010002" },
  { code: "EMP-GDO-003", name: "Citra Maharani", division: "Host Live", position: "Live Host", role: "host_live", join: "2026-04-14", phone: "081210010003" },
  { code: "EMP-GDO-004", name: "Rizky Pratama", division: "Warehouse", position: "Warehouse Supervisor", role: "manager_warehouse", join: "2026-01-05", phone: "081210010004" },
  { code: "EMP-GDO-005", name: "Dimas Saputra", division: "Warehouse", position: "Inventory Staff", role: "staff_warehouse", join: "2026-02-09", phone: "081210010005" },
  { code: "EMP-GDO-006", name: "Rina Oktaviani", division: "Warehouse", position: "Packing Staff", role: "staff_warehouse", join: "2026-05-11", phone: "081210010006" },
  { code: "EMP-GDO-007", name: "Siti Rahmawati", division: "Production", position: "Production Supervisor", role: "manager_production", join: "2026-01-19", phone: "081210010007" },
  { code: "EMP-GDO-008", name: "Andi Setiawan", division: "Production", position: "Cutting Staff", role: "staff_production", join: "2026-03-16", phone: "081210010008" },
  { code: "EMP-GDO-009", name: "Dewi Anggraini", division: "Production", position: "Quality Control", role: "staff_production", join: "2026-06-01", phone: "081210010009" },
];

// Catatan khusus kehadiran (selain libur mingguan hari Minggu)
const SPECIAL_ATT = {
  "EMP-GDO-002:2026-12-10": { status: "SICK", notes: "Izin sakit demam" },
  "EMP-GDO-005:2026-12-18": { status: "LEAVE", notes: "Cuti keperluan keluarga" },
  "EMP-GDO-007:2026-12-05": { status: "SICK", notes: "Izin sakit" },
};

function parseDate(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function isSunday(s) {
  return parseDate(s).getUTCDay() === 0;
}

function dayIndex(s, start) {
  return Math.round((parseDate(s) - parseDate(start)) / 86400000);
}

async function insertRows(db, table, columns, rows, conflictClause) {
  const chunkSize = 100;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const params = [];
    const valueGroups = chunk.map((row) => {
      const ph = row.map((val) => {
        params.push(val);
        return `$${params.length}`;
      });
      return `(${ph.join(",")})`;
    });
    await db.query(
      `INSERT INTO ${table} (${columns.map((c) => `"${c}"`).join(",")})
       VALUES ${valueGroups.join(",")} ${conflictClause}`,
      params
    );
  }
}

async function main() {
  const db = await openScriptDb();
  console.log(`Target database: ${db.label}`);

  try {
    const orgId = (
      await db.query(
        `SELECT id FROM public.organizations WHERE is_active = true ORDER BY created_at LIMIT 1`
      )
    ).rows[0]?.id;
    if (!orgId) throw new Error("Organization tidak ditemukan");

    const actorId =
      (
        await db.query(
          `SELECT p.id FROM public.profiles p JOIN auth.users u ON u.id = p.id
           WHERE u.email = 'owner@local.cbos' LIMIT 1`
        )
      ).rows[0]?.id ??
      (await db.query(`SELECT id FROM public.profiles ORDER BY created_at LIMIT 1`)).rows[0]?.id;

    // Pastikan config sesi S1/S2/S3 ada
    const configs = (
      await db.query(
        `SELECT id, code, name FROM public.work_session_configs WHERE organization_id = $1`,
        [orgId]
      )
    ).rows;
    const cfgMap = new Map(configs.map((c) => [c.code, c]));
    for (const [code, name, ord] of [
      ["S1", "Sesi 1", 1],
      ["S2", "Sesi 2", 2],
      ["S3", "Sesi 3", 3],
    ]) {
      if (!cfgMap.has(code)) {
        const row = (
          await db.query(
            `INSERT INTO public.work_session_configs (organization_id, code, name, sort_order, is_active)
             VALUES ($1,$2,$3,$4,true)
             ON CONFLICT (organization_id, code) DO UPDATE SET name = EXCLUDED.name
             RETURNING id, code, name`,
            [orgId, code, name, ord]
          )
        ).rows[0];
        cfgMap.set(code, row);
      }
    }

    // 1. Employees
    const empRows = EMPLOYEES.map((e) => [
      deterministicUuid(`emp:${e.code}`),
      orgId,
      e.code,
      e.name,
      e.phone,
      `${e.name.toLowerCase().replace(/\s+/g, ".")}@centralbusiness.id`,
      e.role,
      e.role,
      true,
      e.join,
      `Divisi: ${e.division} · Jabatan: ${e.position} · Status: Aktif (data dummy)`,
      actorId,
    ]);
    await insertRows(
      db,
      "public.employees",
      ["id", "organization_id", "employee_code", "full_name", "phone", "email", "worker_type", "role_name", "is_active", "join_date", "notes", "created_by"],
      empRows,
      `ON CONFLICT (organization_id, employee_code) DO UPDATE SET
         full_name = EXCLUDED.full_name, phone = EXCLUDED.phone, email = EXCLUDED.email,
         worker_type = EXCLUDED.worker_type, role_name = EXCLUDED.role_name,
         is_active = true, notes = EXCLUDED.notes, updated_at = now()`
    );

    const empDb = (
      await db.query(
        `SELECT id, employee_code, full_name, role_name FROM public.employees WHERE organization_id = $1 AND employee_code LIKE 'EMP-GDO-%'`,
        [orgId]
      )
    ).rows;
    const empByCode = new Map(empDb.map((e) => [e.employee_code, e]));

    // 2. Attendance & work sessions — 1 bulan: 2026-12-01 s/d 2026-12-28
    const dates = Array.from(
      { length: 28 },
      (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`
    );

    const attRows = [];
    const sessionRows = [];

    for (const e of EMPLOYEES) {
      const emp = empByCode.get(e.code);
      for (const dStr of dates) {
        const special = SPECIAL_ATT[`${e.code}:${dStr}`];
        const host = e.role === "host_live";

        // Libur mingguan hari Minggu untuk non-host
        if (isSunday(dStr) && !host) {
          attRows.push([
            deterministicUuid(`att:${e.code}:${dStr}`),
            orgId,
            emp.id,
            dStr,
            "OFF",
            "Libur mingguan",
            actorId,
            `${dStr}T09:00:00+07:00`,
          ]);
          continue;
        }

        if (special) {
          attRows.push([
            deterministicUuid(`att:${e.code}:${dStr}`),
            orgId,
            emp.id,
            dStr,
            special.status,
            special.notes,
            actorId,
            `${dStr}T09:00:00+07:00`,
          ]);
          continue;
        }

        attRows.push([
          deterministicUuid(`att:${e.code}:${dStr}`),
          orgId,
          emp.id,
          dStr,
          "PRESENT",
          "Hadir sesuai jadwal",
          actorId,
          `${dStr}T09:00:00+07:00`,
        ]);

        const di = dayIndex(dStr, "2026-12-01");

        if (host) {
          // 3 host, masing-masing 2 sesi/hari
          const schedules =
            e.code === "EMP-GDO-001"
              ? [
                  ["S1", "09:00", "11:30"],
                  ["S2", "13:00", "15:30"],
                ]
              : e.code === "EMP-GDO-002"
              ? [
                  ["S2", "15:30", "18:00"],
                  ["S3", "19:30", "22:00"],
                ]
              : [
                  ["S1", "09:00", "11:30"],
                  ["S3", "19:30", "22:00"],
                ];
          const baseSeed = e.code === "EMP-GDO-001" ? 0 : e.code === "EMP-GDO-002" ? 1 : 2;
          schedules.forEach(([scode, start, end], sIdx) => {
            const cfg = cfgMap.get(scode);
            const wave = (baseSeed * 7 + sIdx * 5 + di) % 9;
            const units = 26 + wave * 4 + (sIdx === 1 ? 6 : 0);
            const ot = (di + baseSeed + sIdx) % 5 === 0 ? 15 + ((di % 3) * 5) : 0;
            sessionRows.push([
              deterministicUuid(`ws:${e.code}:${dStr}:${scode}`),
              orgId,
              emp.id,
              dStr,
              cfg?.id ?? null,
              scode,
              cfg?.name ?? `Sesi ${scode.slice(1)}`,
              start,
              end,
              0,
              units,
              ot,
              `Live sale ${e.position} ${e.name} — sesi ${scode} (data dummy)`,
              "VERIFIED",
              actorId,
              actorId,
              `${dStr}T${Number(end.split(":")[0]) >= 22 ? "22:30" : end}:00+07:00`,
            ]);
          });
        } else {
          const cfg = cfgMap.get("S1");
          const ot = di % 4 === 0 ? 30 + (di % 3) * 15 : 0;
          const shiftText =
            e.role === "staff_production" || e.role === "manager_production"
              ? e.position
              : e.position;
          sessionRows.push([
            deterministicUuid(`ws:${e.code}:${dStr}:S1`),
            orgId,
            emp.id,
            dStr,
            cfg?.id ?? null,
            "S1",
            cfg?.name ?? "Sesi 1",
            "08:30",
            "17:00",
            0,
            0,
            ot,
            `${shiftText} — operasional harian${ot ? ` + lembur ${ot} menit` : ""} (data dummy)`,
            "VERIFIED",
            actorId,
            actorId,
            `${dStr}T17:00:00+07:00`,
          ]);
        }
      }
    }

    await insertRows(
      db,
      "public.employee_attendances",
      [
        "id", "organization_id", "employee_id", "attendance_date",
        "attendance_status", "notes", "confirmed_by", "confirmed_at",
      ],
      attRows,
      `ON CONFLICT (organization_id, employee_id, attendance_date) DO UPDATE SET
         attendance_status = EXCLUDED.attendance_status, notes = EXCLUDED.notes,
         confirmed_by = EXCLUDED.confirmed_by, confirmed_at = EXCLUDED.confirmed_at,
         updated_at = now()`
    );

    await insertRows(
      db,
      "public.work_sessions",
      [
        "id", "organization_id", "employee_id", "session_date", "session_config_id",
        "session_code", "session_label", "start_time", "end_time",
        "sales_amount", "units_sold", "overtime_minutes", "notes",
        "verification_status", "verified_by", "created_by", "created_at",
      ],
      sessionRows,
      `ON CONFLICT (organization_id, employee_id, session_date, session_code) DO UPDATE SET
         sales_amount = EXCLUDED.sales_amount, units_sold = EXCLUDED.units_sold,
         overtime_minutes = EXCLUDED.overtime_minutes, notes = EXCLUDED.notes,
         verification_status = EXCLUDED.verification_status, updated_at = now()`
    );

    const verify = (
      await db.query(
        `SELECT
           (SELECT count(*)::int FROM public.employees WHERE organization_id = $1 AND employee_code LIKE 'EMP-GDO-%') AS employees,
           (SELECT count(*)::int FROM public.employee_attendances WHERE organization_id = $1) AS attendance,
           (SELECT count(*)::int FROM public.work_sessions WHERE organization_id = $1) AS sessions,
           (SELECT COALESCE(sum(sales_amount),0)::bigint FROM public.work_sessions WHERE organization_id = $1 AND session_date >= '2026-12-01' AND session_date <= '2026-12-28') AS total_sales,
           (SELECT COALESCE(sum(units_sold),0)::int FROM public.work_sessions WHERE organization_id = $1 AND session_date >= '2026-12-01' AND session_date <= '2026-12-28') AS total_units`,
        [orgId]
      )
    ).rows[0];
    console.log("Verifikasi:", JSON.stringify(verify));
    console.log("Seed karyawan + performa 1 bulan selesai.");
  } finally {
    await db.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
