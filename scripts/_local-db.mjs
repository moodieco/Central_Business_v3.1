import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { uuid_ossp } from "@electric-sql/pglite/contrib/uuid_ossp";

const ROOT = process.cwd();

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
  const localDirRaw = (process.env.LOCAL_DB_DIR ?? fileEnv.LOCAL_DB_DIR ?? "").trim();
  const localDir = localDirRaw
    ? path.resolve(ROOT, localDirRaw)
    : path.join(ROOT, ".data", "pgdata");
  return { localDir };
}

export async function openScriptDb() {
  const cfg = resolveDbConfig();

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
