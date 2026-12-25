import fs from "node:fs";
import path from "node:path";
import { openScriptDb } from "./_local-db.mjs";

const ROOT = process.cwd();

async function main() {
  const db = await openScriptDb();
  console.log(`Target database: ${db.label}`);

  const migDir = path.join(ROOT, "supabase", "migrations");
  const files = fs
    .readdirSync(migDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  try {
    // Ensure standalone auth schema exists before running 0001+ on a fresh PostgreSQL database
    await db.exec(`
      CREATE EXTENSION IF NOT EXISTS pgcrypto;
      CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
      CREATE SCHEMA IF NOT EXISTS auth;
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
      END $$;
      CREATE TABLE IF NOT EXISTS auth.users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email text UNIQUE,
        encrypted_password text,
        email_confirmed_at timestamptz DEFAULT now(),
        last_sign_in_at timestamptz,
        raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $$;
      CREATE OR REPLACE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$
        SELECT COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), current_user::text);
      $$;
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        filename text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    const appliedRes = await db.query(`SELECT filename FROM public.schema_migrations`);
    const applied = new Set(appliedRes.rows.map((r) => r.filename));

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`[SKIP] ${file} (sudah diterapkan)`);
        continue;
      }
      const sql = fs.readFileSync(path.join(migDir, file), "utf8");
      console.log(`[RUN ] ${file}...`);
      await db.exec(sql);
      await db.query(`INSERT INTO public.schema_migrations (filename) VALUES ($1) ON CONFLICT DO NOTHING`, [file]);
      console.log(`[OK  ] ${file}`);
    }
  } finally {
    await db.end();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
