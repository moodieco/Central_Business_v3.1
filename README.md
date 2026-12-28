# Central Business OS (CBOS)

Platform operasional bisnis terpadu: **Central Control**, **Finance**, **Payroll**, **Production**, dan **Warehouse** (Next.js App Router + TypeScript + Tailwind CSS + PGlite + PWA).

Aplikasi ini berjalan **100% lokal** — database PostgreSQL tertanam (PGlite, `@electric-sql/pglite`) di folder `.data/pgdata`, autentikasi standalone, font di-host sendiri, tanpa layanan cloud/Supabase dan tanpa koneksi database eksternal.

## Setup Lokal

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Konfigurasi Environment:**
   Salin `.env.example` menjadi `.env.local` lalu isi:
   - `AUTH_SECRET` — Secret HMAC untuk cookie sesi (`openssl rand -hex 32`)
   - `LOCAL_DB_DIR` — Folder data PGlite (default `.data/pgdata`)
   - `LOCAL_OWNER_EMAIL`, `LOCAL_OWNER_NAME`, `LOCAL_OWNER_PASSWORD` — Akun owner awal yang dibuat otomatis saat database pertama kali dibuka. Jika `LOCAL_OWNER_PASSWORD` kosong, password acak dibuat dan dicetak sekali di log server.
3. **Jalankan Development Server:**
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000` (atau `npx next dev -p 3001` jika port dipakai aplikasi lain). Migrasi SQL di `db/migrations/` diterapkan otomatis saat database lokal pertama kali dibuka.
4. **Migrasi manual (opsional):**
   ```bash
   npm run db:migrate
   ```
5. **(Opsional) Seed Data Dummy:**
   ```bash
   npm run seed:dummy
   ```

> **Catatan PGlite:** hanya satu proses yang boleh membuka `.data/pgdata`. Hentikan dev server sebelum menjalankan script (`db:migrate`, seed) yang memakai database.

## Scripts

- `npm run dev` — Jalankan server pengembangan
- `npm run build` — Build produksi (`next build`, output standalone)
- `npm run start` — Jalankan build produksi
- `npm run typecheck` — Pemeriksaan TypeScript (`tsc --noEmit`)
- `npm run db:migrate` — Terapkan seluruh migrasi SQL (`db/migrations/`) ke database lokal
- `npm run create:owner -- <email> <password> "<Nama>"` — Buat/reset akun Owner
- `npm run seed:dummy` — Seed data dasar ke database lokal

Script tambahan di `scripts/`: `seed-girlsdo-dummy.mjs` (katalog produk + stok awal Girlsdo), `seed-employees-dummy.mjs` (9 karyawan + 28 hari absensi & sesi kerja), `setup-hpp-inventory.mjs` (HPP per produk + sinkronisasi batch/valuasi).

## Backup Sistem

Script backup harian PostgreSQL dipertahankan apa adanya di `scripts/vps-daily-backup.sh` (format `.sql.gz` + checksum SHA-256 + retensi 7 hari, dijadwalkan cron di server database). Untuk database lokal PGlite, backup cukup dengan menyalin folder `.data/pgdata` saat server berhenti.
