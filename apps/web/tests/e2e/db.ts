import { Pool } from "pg";

/**
 * Test-only clean-up straight in PostgreSQL (the app itself never talks to the
 * database; only the API does). Skipped when DATABASE_URL is not set.
 */
export async function withDb(fn: (db: Pool) => Promise<void>) {
  const url = process.env.DATABASE_URL;
  if (!url) return;
  const db = new Pool({ connectionString: url, max: 1 });
  try {
    await fn(db);
  } finally {
    await db.end();
  }
}
