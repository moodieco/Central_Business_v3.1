import { createLocalPoolAdapter, type DbPool } from "./local-pglite";

declare global {
  // eslint-disable-next-line no-var
  var __cbosPgPool: DbPool | undefined;
}

export function getPool(): DbPool {
  if (!globalThis.__cbosPgPool) {
    globalThis.__cbosPgPool = createLocalPoolAdapter();
  }
  return globalThis.__cbosPgPool;
}
