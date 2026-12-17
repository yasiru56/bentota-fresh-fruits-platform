/**
 * Loads the shop's real content (content/shop.ts + content/photos) into the
 * database in DATABASE_URL, and the photos into the photo store:
 *
 *   npm run content:load
 *
 * - removes all sample data (rows flagged is_sample)
 * - sets shop details in Settings
 * - creates fruit types, products (with photos) and delivery areas
 * Safe to re-run: existing products with the same web address are left alone.
 *
 * The owner hasn't set prices yet, so products are "Price coming soon".
 * DEMO_PRICES=true gives every product a demo price instead, so you can
 * place test orders (never use it for the real shop).
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../src/config.ts";
import { createPool, transaction } from "../src/db.ts";
import { migrate } from "../src/migrate.ts";
import { createStorage } from "../src/storage.ts";
import { categories, deliveryAreas, products, store } from "../content/shop.ts";

const config = loadConfig();
const db = createPool(config);
const storage = createStorage(config);
const demoPrices = process.env.DEMO_PRICES === "true";
const PHOTOS_DIR = fileURLToPath(new URL("../content/photos/", import.meta.url));

const MORNING = { label: "9:00 – 12:00", start: "09:00", end: "12:00" };
const AFTERNOON = { label: "14:00 – 17:00", start: "14:00", end: "17:00" };

try {
  await migrate(db);
  const uploaded: string[] = [];
  await transaction(db, async (tx) => {
    // 1. Sample data out (photo files of sample products too).
    const { rows: samplePhotos } = await tx.query<{ path: string }>(
      "select i.path from product_images i join products p on p.id = i.product_id where p.is_sample",
    );
    for (const table of ["orders", "messages", "products", "categories", "delivery_zones"]) {
      await tx.query(`delete from ${table} where is_sample`);
    }
    await storage.delete(samplePhotos.map((p) => p.path));
    console.log("✔ sample data removed");

    // 2. Shop details.
    await tx.query("update settings set value = value || $1::jsonb where key = 'store'", [
      JSON.stringify(store),
    ]);
    console.log("✔ shop details saved");

    // 3. Fruit types.
    const categoryIds = new Map<string, string>();
    for (const [i, c] of categories.entries()) {
      const { rows } = await tx.query<{ id: string }>(
        `insert into categories (slug, name, sort_order) values ($1, $2, $3)
         on conflict (slug) do update set name = excluded.name, sort_order = excluded.sort_order
         returning id`,
        [c.slug, c.name, i],
      );
      categoryIds.set(c.slug, rows[0].id);
    }
    console.log(`✔ ${categories.length} fruit types`);

    // 4. Products, packs and photos.
    let created = 0;
    for (const [n, p] of products.entries()) {
      const existing = await tx.query("select 1 from products where slug = $1", [p.slug]);
      if (existing.rowCount) continue; // keep the owner's edits
      const { rows } = await tx.query<{ id: string }>(
        `insert into products (slug, name, category_id, origin, channel, description, storage_tips, featured)
         values ($1, $2, $3, 'imported', 'both', $4, $5, $6) returning id`,
        [
          p.slug,
          p.name,
          categoryIds.get(p.category),
          p.description,
          p.storageTips,
          p.featured ?? false,
        ],
      );
      const productId = rows[0].id;
      // Demo prices: LKR 900–1,950 per kg, the same every run.
      const price = demoPrices ? 900 + ((n * 150) % 1100) : null;
      await tx.query(
        `insert into product_packs (product_id, label, weight_g, price, availability)
         values ($1, '1 kg', 1000, $2, $3)`,
        [productId, price, price === null ? "coming-soon" : "in-stock"],
      );
      for (const [i, photo] of p.photos.entries()) {
        const path = `products/${productId}/${photo.file}`;
        await storage.put(path, await readFile(PHOTOS_DIR + photo.file), "image/webp");
        uploaded.push(path);
        await tx.query(
          "insert into product_images (product_id, path, alt, sort_order) values ($1, $2, $3, $4)",
          [productId, path, photo.alt, i],
        );
      }
      created++;
    }
    console.log(
      `✔ ${created} products created (${products.length - created} already there)${demoPrices ? " with demo prices" : ""}`,
    );

    // 5. Delivery areas. Placeholder fees stay flagged until an Admin saves the real ones.
    let areas = 0;
    for (const [i, name] of deliveryAreas.entries()) {
      const existing = await tx.query("select 1 from delivery_zones where name = $1", [name]);
      if (existing.rowCount) continue;
      const { rows } = await tx.query<{ id: string }>(
        `insert into delivery_zones (name, fee, min_order, days, sort_order, is_sample)
         values ($1, 400, 2000, '{1,2,3,4,5,6}', $2, true) returning id`,
        [name, i],
      );
      for (const [k, slot] of [MORNING, AFTERNOON].entries()) {
        await tx.query(
          `insert into delivery_slots (zone_id, label, start_time, end_time, cutoff_hours, sort_order)
           values ($1, $2, $3, $4, 2, $5)`,
          [rows[0].id, slot.label, slot.start, slot.end, k],
        );
      }
      areas++;
    }
    console.log(`✔ ${areas} delivery areas (placeholder fee LKR 400, minimum LKR 2,000)`);
  }).catch(async (error) => {
    await storage.delete(uploaded); // the database rolled back: remove the copied photos too
    throw error;
  });
  console.log("Done. Set real prices in Admin → Products and fees in Admin → Delivery areas.");
} catch (error) {
  console.error(`✖ ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await db.end();
}
