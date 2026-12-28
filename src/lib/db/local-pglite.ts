import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { uuid_ossp } from "@electric-sql/pglite/contrib/uuid_ossp";

export interface DbQueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
  fields: unknown[];
}

export interface DbPool {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<DbQueryResult<T>>;
}

const PG_PARSERS = {
  20: (val: string) => Number(val), // INT8 / BIGINT
  1700: (val: string) => Number(val), // NUMERIC
  1082: (val: string) => val, // DATE -> YYYY-MM-DD
  1114: (val: string) => val.replace(" ", "T"), // TIMESTAMP
  1184: (val: string) => val.replace(" ", "T"), // TIMESTAMPTZ
};

declare global {
  // eslint-disable-next-line no-var
  var __cbosPgliteInstance: PGlite | undefined;
  // eslint-disable-next-line no-var
  var __cbosPgliteInitPromise: Promise<PGlite> | undefined;
}

export function getLocalDbDir(): string {
  if (process.env.LOCAL_DB_DIR?.trim()) {
    return path.resolve(process.cwd(), process.env.LOCAL_DB_DIR.trim());
  }
  return path.join(process.cwd(), ".data", "pgdata");
}

async function bootstrapSchema(db: PGlite): Promise<void> {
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

  const migDir = path.join(process.cwd(), "db", "migrations");
  if (!fs.existsSync(migDir)) return;

  const files = fs
    .readdirSync(migDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const appliedRes = await db.query<{ filename: string }>(
    `SELECT filename FROM public.schema_migrations`
  );
  const applied = new Set(appliedRes.rows.map((r) => r.filename));

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(migDir, file), "utf8");
    await db.exec(sql);
    await db.query(
      `INSERT INTO public.schema_migrations (filename) VALUES ($1) ON CONFLICT DO NOTHING`,
      [file]
    );
  }
}

async function ensureDefaultOrgAndOwner(db: PGlite): Promise<void> {
  const orgRes = await db.query<{ id: string }>(
    `SELECT id FROM public.organizations WHERE is_active = true ORDER BY created_at LIMIT 1`
  );
  let orgId = orgRes.rows[0]?.id ?? null;
  if (!orgId) {
    const insOrg = await db.query<{ id: string }>(
      `INSERT INTO public.organizations (code, name, legal_name, currency, timezone)
       VALUES ('ORG-001', 'Central Business OS', 'Central Business OS', 'IDR', 'Asia/Jakarta')
       RETURNING id`
    );
    orgId = insOrg.rows[0]?.id ?? null;
  }

  const userCountRes = await db.query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt FROM auth.users`
  );
  const userCount = Number(userCountRes.rows[0]?.cnt ?? 0);
  if (userCount > 0) return;

  const email = (process.env.LOCAL_OWNER_EMAIL || "owner@local.cbos").trim();
  // Never fall back to a hardcoded password. If LOCAL_OWNER_PASSWORD is unset,
  // generate a random one and print it once for the operator.
  const configuredPassword = (process.env.LOCAL_OWNER_PASSWORD || "").trim();
  const password =
    configuredPassword || crypto.randomBytes(18).toString("base64url");
  const fullName = process.env.LOCAL_OWNER_NAME || "Owner";
  if (!configuredPassword) {
    console.info(
      `[Local DB] LOCAL_OWNER_PASSWORD unset — generated one-time owner password for ${email}: ${password}`
    );
  }

  const created = await db.query<{ id: string }>(
    `SELECT id FROM auth.create_standalone_user($1, $2, $3::jsonb)`,
    [email, password, JSON.stringify({ full_name: fullName, role: "owner" })]
  );
  const userId = created.rows[0]?.id;
  if (!userId) return;

  await db.query(
    `UPDATE public.profiles
     SET full_name = $1, role = 'owner', is_active = true, organization_id = COALESCE(organization_id, $2)
     WHERE id = $3`,
    [fullName, orgId, userId]
  );

  await db.query(
    `INSERT INTO public.user_app_access (user_id, app_key, has_access)
     SELECT $1, app_key, true
     FROM unnest(ARRAY['control','finance','payroll','production','warehouse']) AS app_key
     ON CONFLICT (user_id, app_key) DO UPDATE SET has_access = true`,
    [userId]
  );

  console.info(
    `[Local DB] Initialized local PostgreSQL database and created default owner account: ${email}`
  );
}

async function initLocalPglite(): Promise<PGlite> {
  if (globalThis.__cbosPgliteInstance) {
    return globalThis.__cbosPgliteInstance;
  }

  const dataDir = getLocalDbDir();
  let db: PGlite;
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    db = new PGlite({
      dataDir,
      extensions: { pgcrypto, uuid_ossp },
      parsers: PG_PARSERS,
    });
    await db.waitReady;
  } catch (err) {
    console.warn(
      `[Local DB] Failed to open persistent PGlite at ${dataDir}, falling back to in-memory PGlite:`,
      err instanceof Error ? err.message : err
    );
    db = new PGlite({
      extensions: { pgcrypto, uuid_ossp },
      parsers: PG_PARSERS,
    });
    await db.waitReady;
  }

  await bootstrapSchema(db);
  await ensureDefaultOrgAndOwner(db);

  globalThis.__cbosPgliteInstance = db;
  return db;
}

export function getLocalPglite(): Promise<PGlite> {
  if (!globalThis.__cbosPgliteInitPromise) {
    globalThis.__cbosPgliteInitPromise = initLocalPglite().catch((err) => {
      globalThis.__cbosPgliteInitPromise = undefined;
      throw err;
    });
  }
  return globalThis.__cbosPgliteInitPromise;
}

export function createLocalPoolAdapter(): DbPool {
  const runQuery = async <T = Record<string, unknown>>(text: string, params?: unknown[]) => {
    const db = await getLocalPglite();
    const res = await db.query<T>(text, params);
    return {
      rows: res.rows,
      rowCount: res.affectedRows ?? res.rows.length,
      fields: res.fields ?? [],
    };
  };

  return { query: runQuery };
}
