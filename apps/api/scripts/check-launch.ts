/**
 * Launch check. Fails while the database in DATABASE_URL still has sample
 * data, missing shop details, template policies or products without photos.
 *
 *   npm run check:launch
 *
 * Run it against production before going public and before every release.
 */
import { loadConfig } from "../src/config.ts";
import { createPool } from "../src/db.ts";

const db = createPool(loadConfig());
const problems: string[] = [];

try {
  for (const table of ["categories", "products", "delivery_zones", "orders", "messages"]) {
    const { rows } = await db.query<{ count: number }>(
      `select count(*) from ${table} where is_sample`,
    );
    if (rows[0].count) problems.push(`${rows[0].count} sample row(s) left in ${table}`);
  }

  const { rows: settings } = await db.query<{ key: string; value: Record<string, unknown> }>(
    "select key, value from settings",
  );
  const store = settings.find((s) => s.key === "store")?.value ?? {};
  for (const field of ["whatsapp", "email", "address"]) {
    if (!store[field]) problems.push(`Settings → Shop details: "${field}" is empty`);
  }
  if (!Array.isArray(store.phones) || store.phones.length === 0) {
    problems.push("Settings → Shop details: add at least one phone number");
  }
  const orders = settings.find((s) => s.key === "orders")?.value ?? {};
  if (!orders.orderEmail) problems.push("Settings → Order rules: set the new-order email");

  const { rows: policies } = await db.query<{ title: string }>(
    "select title from policies where is_template",
  );
  for (const p of policies) problems.push(`Policies: “${p.title}” is still a template`);

  const { rows: noPhoto } = await db.query<{ slug: string }>(
    `select slug from products p where p.active and p.archived_at is null
       and not exists (select 1 from product_images i where i.product_id = p.id)`,
  );
  for (const p of noPhoto) problems.push(`product "${p.slug}" has no photos`);

  const { rows: zones } = await db.query<{ count: number }>(
    "select count(*) from delivery_zones where active",
  );
  if (!zones[0].count) problems.push("there are no active delivery areas");

  if (problems.length) {
    console.error(`✖ Not ready to launch (${problems.length} problem(s)):`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exitCode = 1;
  } else {
    console.log("✔ Ready to launch: no sample data, shop details complete, policies reviewed.");
  }
} finally {
  await db.end();
}
