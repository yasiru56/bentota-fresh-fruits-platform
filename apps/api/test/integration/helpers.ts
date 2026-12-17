import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../src/app.ts";
import { hashPassword } from "../../src/auth/passwords.ts";
import { loadConfig } from "../../src/config.ts";
import { createPool, type Db } from "../../src/db.ts";
import type { EmailMessage, Mailer } from "../../src/email.ts";
import { migrate } from "../../src/migrate.ts";
import { createStorage } from "../../src/storage.ts";

/**
 * Integration tests run the real API against a real PostgreSQL database.
 * TEST_DATABASE_URL must point to a database that can be wiped (never production):
 *
 *   TEST_DATABASE_URL=postgres://bff:bff@localhost:5432/bff_test npm run test:integration
 */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";
export const hasTestDb = /_test\b/.test(TEST_DATABASE_URL);

export interface TestContext {
  app: FastifyInstance;
  db: Db;
  sent: EmailMessage[];
  storageDir: string;
  close(): Promise<void>;
}

/** A fresh, empty, migrated database and an app instance around it. */
export async function setup(): Promise<TestContext> {
  if (!hasTestDb) throw new Error("Set TEST_DATABASE_URL to a database whose name ends in _test.");
  const db = createPool({
    DATABASE_URL: TEST_DATABASE_URL,
    DATABASE_SSL: "disable",
    DATABASE_POOL_MAX: 5,
  });
  await db.query("drop schema public cascade; create schema public;");
  await migrate(db, () => {});

  const storageDir = await mkdtemp(join(tmpdir(), "bff-photos-"));
  const config = loadConfig({
    NODE_ENV: "test",
    DATABASE_URL: TEST_DATABASE_URL,
    STORAGE_DIR: storageDir,
    SITE_URL: "http://shop.test",
    SHOP_ORDER_EMAIL: "shop@example.test",
  });
  const sent: EmailMessage[] = [];
  const mailer: Mailer = {
    async send(message) {
      sent.push(message);
      return true;
    },
  };
  const app = await buildApp({ config, db, storage: createStorage(config), mailer });
  await app.ready();
  return {
    app,
    db,
    sent,
    storageDir,
    async close() {
      await app.close();
      await db.end();
      await rm(storageDir, { recursive: true, force: true });
    },
  };
}

export async function createUser(
  db: Db,
  email: string,
  password: string,
  role: "admin" | "manager",
) {
  const { rows } = await db.query<{ id: string }>(
    "insert into users (email, name, role, password_hash) values ($1, $2, $3, $4) returning id",
    [email, role === "admin" ? "Test Admin" : "Test Manager", role, await hashPassword(password)],
  );
  return rows[0].id;
}

export async function login(
  app: FastifyInstance,
  email: string,
  password: string,
): Promise<string> {
  const res = await app.inject({
    method: "POST",
    url: "/v1/auth/login",
    payload: { email, password },
  });
  if (res.statusCode !== 200) throw new Error(`login failed: ${res.body}`);
  return res.json().token;
}

export const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

/** A small catalogue: one counted pack, one normal pack, a hidden and an archived product. */
export async function seedCatalogue(db: Db) {
  const cat = (
    await db.query<{ id: string }>(
      "insert into categories (slug, name) values ('melons', 'Melons') returning id",
    )
  ).rows[0].id;
  const insertProduct = async (slug: string, extra = "") =>
    (
      await db.query<{ id: string }>(
        `insert into products (slug, name, category_id, origin ${extra ? ", active, archived_at" : ""})
         values ($1, $2, $3, 'local' ${extra}) returning id`,
        [slug, slug.replace("-", " "), cat],
      )
    ).rows[0].id;

  const melon = await insertProduct("rock-melon");
  const counted = (
    await db.query<{ id: string }>(
      `insert into product_packs (product_id, label, weight_g, price, track_stock, stock_qty)
       values ($1, '1 piece', 1200, 800, true, 10) returning id`,
      [melon],
    )
  ).rows[0].id;
  const papaya = await insertProduct("red-papaya");
  const normal = (
    await db.query<{ id: string }>(
      "insert into product_packs (product_id, label, weight_g, price) values ($1, '1 kg', 1000, 500) returning id",
      [papaya],
    )
  ).rows[0].id;
  const hidden = await insertProduct("hidden-fruit", ", false, null");
  await db.query(
    "insert into product_packs (product_id, label, weight_g, price) values ($1, '1 kg', 1000, 300)",
    [hidden],
  );
  const archived = await insertProduct("old-fruit", ", true, now()");
  await db.query(
    "insert into product_packs (product_id, label, weight_g, price) values ($1, '1 kg', 1000, 300)",
    [archived],
  );

  const zone = (
    await db.query<{ id: string }>(
      `insert into delivery_zones (name, fee, min_order, days) values ('Bentota', 200, 0, '{0,1,2,3,4,5,6}') returning id`,
    )
  ).rows[0].id;
  const slot = (
    await db.query<{ id: string }>(
      `insert into delivery_slots (zone_id, label, start_time, end_time, cutoff_hours)
       values ($1, '18:00 – 21:00', '18:00', '21:00', 0) returning id`,
      [zone],
    )
  ).rows[0].id;
  await db.query(
    `insert into delivery_zones (name, fee, min_order, days, active) values ('Closed area', 200, 0, '{1}', false)`,
  );
  return { category: cat, melon, papaya, countedPack: counted, normalPack: normal, zone, slot };
}
