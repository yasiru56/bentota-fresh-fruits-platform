import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { Db } from "./db.ts";

/**
 * A tiny migration runner. Every file in migrations/ runs once, in name order,
 * inside its own transaction. Applied files are recorded in schema_migrations.
 *
 * An advisory lock makes it safe when several copies of the API start at the
 * same time (for example 3 pods in Kubernetes): only one runs the migrations,
 * the others wait and then find nothing left to do.
 */
const MIGRATIONS_DIR = fileURLToPath(new URL("../migrations/", import.meta.url));
const LOCK_ID = 727_001; // any fixed number, shared by all copies of the API

export async function migrate(db: Db, log: (msg: string) => void = console.log): Promise<string[]> {
  const client = await db.connect();
  const applied: string[] = [];
  try {
    await client.query("select pg_advisory_lock($1)", [LOCK_ID]);
    await client.query(`
      create table if not exists schema_migrations (
        version    text primary key,
        applied_at timestamptz not null default now()
      )`);
    const done = new Set(
      (await client.query<{ version: string }>("select version from schema_migrations")).rows.map(
        (r) => r.version,
      ),
    );
    const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort();

    for (const file of files) {
      if (done.has(file)) continue;
      const sql = await readFile(MIGRATIONS_DIR + file, "utf8");
      try {
        await client.query("begin");
        await client.query(sql);
        await client.query("insert into schema_migrations (version) values ($1)", [file]);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw new Error(`Migration ${file} failed: ${(error as Error).message}`, { cause: error });
      }
      applied.push(file);
      log(`✔ applied ${file}`);
    }
    if (applied.length === 0) log("✔ database is up to date");
    return applied;
  } finally {
    await client.query("select pg_advisory_unlock($1)", [LOCK_ID]).catch(() => {});
    client.release();
  }
}

// `npm run migrate` (or `node dist/migrate.js` in production) runs this file directly.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { loadConfig } = await import("./config.ts");
  const { createPool } = await import("./db.ts");
  const db = createPool(loadConfig());
  try {
    await migrate(db);
  } catch (error) {
    console.error(`✖ ${(error as Error).message}`);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}
