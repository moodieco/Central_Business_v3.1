import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { uuid_ossp } from "@electric-sql/pglite/contrib/uuid_ossp";

const { Pool, types } = pg;
const ROOT = process.cwd();

types.setTypeParser(20, (val) => Number(val));
types.setTypeParser(1700, (val) => Number(val));
types.setTypeParser(1082, (val) => val);
types.setTypeParser(1114, (val) => val.replace(" ", "T"));
types.setTypeParser(1184, (val) => val.replace(" ", "T"));

const PG_PARSERS = {
  20: (val) => Number(val),
  1700: (val) => Number(val),
  1082: (val) => val,
  1114: (val) => val.replace(" ", "T"),
  1184: (val) => val.replace(" ", "T"),
};

export function loadEnvLocal() {
  const env = {};
  const envPath = path.join(ROOT, ".env.local");
  if (!fs.existsSync(envPath)) return env;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const idx = trimmed.indexOf("=");
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    env[key] = val;
  }
  return env;
}

export function resolveDbConfig() {
  const fileEnv = loadEnvLocal();
  const dbUrl = (process.env.DATABASE_URL ?? fileEnv.DATABASE_URL ?? "").trim();
  const useLocalFlag = (process.env.USE_LOCAL_DB ?? fileEnv.USE_LOCAL_DB ?? "").trim();
  const isLocal = !(useLocalFlag === "false" && Boolean(dbUrl));

  const localDirRaw =
    process.env.LOCAL_DB_DIR ??
    fileEnv.LOCAL_DB_DIR ??
    (dbUrl.startsWith("pglite://") ? dbUrl.slice("pglite://".length).trim() : "") ??
    "";
  const localDir = localDirRaw
    ? path.resolve(ROOT, localDirRaw)
    : path.join(ROOT, ".data", "pgdata");

  const useSsl =
    (process.env.DATABASE_SSL ?? fileEnv.DATABASE_SSL) === "true" ||
    dbUrl.includes("sslmode=require");

  return { isLocal, dbUrl, localDir, useSsl };
}

export async function openScriptDb() {
  const cfg = resolveDbConfig();
  if (!cfg.isLocal) {
    const pool = new Pool({
      connectionString: cfg.dbUrl,
      ssl: cfg.useSsl ? { rejectUnauthorized: false } : undefined,
    });
    return {
      isLocal: false,
      label: `PostgreSQL (${cfg.dbUrl.replace(/:[^:@/]+@/, ":***@")})`,
      query: (sql, params) => pool.query(sql, params),
      exec: (sql) => pool.query(sql),
      end: () => pool.end(),
    };
  }

  fs.mkdirSync(cfg.localDir, { recursive: true });
  const db = new PGlite({
    dataDir: cfg.localDir,
    extensions: { pgcrypto, uuid_ossp },
    parsers: PG_PARSERS,
  });
  await db.waitReady;

  return {
    isLocal: true,
    label: `Local PGlite (${cfg.localDir})`,
    query: async (sql, params) => {
      const res = await db.query(sql, params);
      return {
        rows: res.rows,
        rowCount: res.affectedRows ?? res.rows.length,
        fields: res.fields ?? [],
      };
    },
    exec: async (sql) => {
      await db.exec(sql);
    },
    end: () => db.close(),
  };
}
