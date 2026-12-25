import { Pool, types } from "pg";
import { createLocalPoolAdapter, isLocalDatabaseMode } from "./local-pglite";

// Preserve DATE, TIMESTAMP, TIMESTAMPTZ as ISO-like strings and parse INT8 / NUMERIC as JS numbers
types.setTypeParser(20, (val: string) => Number(val));
types.setTypeParser(1700, (val: string) => Number(val));
types.setTypeParser(1082, (val: string) => val);
types.setTypeParser(1114, (val: string) => val.replace(" ", "T"));
types.setTypeParser(1184, (val: string) => val.replace(" ", "T"));

declare global {
  // eslint-disable-next-line no-var
  var __cbosPgPool: Pool | undefined;
}

export { isLocalDatabaseMode };

function createPool(): Pool {
  if (isLocalDatabaseMode()) {
    return createLocalPoolAdapter();
  }

  const connectionString = process.env.DATABASE_URL!.trim();
  const useSsl =
    process.env.DATABASE_SSL === "true" ||
    connectionString.includes("sslmode=require");

  return new Pool({
    connectionString,
    max: Number(process.env.DATABASE_POOL_MAX ?? 20),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 8_000,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  });
}

export function getPool(): Pool {
  if (!globalThis.__cbosPgPool) {
    globalThis.__cbosPgPool = createPool();
  }
  return globalThis.__cbosPgPool;
}
