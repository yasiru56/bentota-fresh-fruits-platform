import pg from "pg";
import type { Config } from "./config.ts";

const { Pool, types } = pg;

// Return DATE columns as plain "YYYY-MM-DD" strings (no time-zone shifts).
types.setTypeParser(1082, (value) => value);
// BIGINT (count(*)) as a JavaScript number; our counts are small.
types.setTypeParser(20, (value) => Number.parseInt(value, 10));

export type Db = pg.Pool;
export type Tx = pg.PoolClient;
/** Something that can run a query: the pool or a transaction. */
export type Queryable = Pick<pg.Pool, "query">;

export function createPool(
  config: Pick<Config, "DATABASE_URL" | "DATABASE_SSL" | "DATABASE_POOL_MAX">,
): Db {
  return new Pool({
    connectionString: config.DATABASE_URL,
    max: config.DATABASE_POOL_MAX,
    ssl: config.DATABASE_SSL === "require" ? { rejectUnauthorized: false } : undefined,
    // Fail fast instead of hanging when the database is down.
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    application_name: "bff-api",
  });
}

/** Runs `work` in one transaction: everything is saved, or nothing is. */
export async function transaction<T>(db: Db, work: (tx: Tx) => Promise<T>): Promise<T> {
  const client = await db.connect();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/** PostgreSQL error codes we handle on purpose. */
export const PG = {
  UNIQUE_VIOLATION: "23505",
  FK_VIOLATION: "23503",
  CHECK_VIOLATION: "23514",
} as const;

export function pgCode(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "code" in error
    ? String((error as { code: unknown }).code)
    : undefined;
}
