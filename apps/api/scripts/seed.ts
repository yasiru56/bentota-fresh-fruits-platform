/**
 * Loads sample data into the database in DATABASE_URL:
 *
 *   npm run seed
 *
 * Safe to re-run: it first deletes rows flagged `is_sample` and never touches
 * real data. Refuses to run when NODE_ENV=production.
 *
 * Optional: set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD to also create (or
 * update) a staff Admin login for local testing.
 */
import { randomUUID } from "node:crypto";
import { hashPassword } from "../src/auth/passwords.ts";
import { loadConfig } from "../src/config.ts";
import { createPool, transaction, type Tx } from "../src/db.ts";
import { migrate } from "../src/migrate.ts";
import { categories, products } from "../seed/catalogue.ts";
import { zones } from "../seed/delivery.ts";
import { messages } from "../seed/messages.ts";

const config = loadConfig();
if (config.NODE_ENV === "production") {
  console.error("✖ Refusing to seed sample data in production.");
  process.exit(1);
}
const db = createPool(config);

/** Today in Sri Lanka as YYYY-MM-DD, plus an offset in days. */
function colomboDate(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" }).format(now);
}

async function clearSampleData(tx: Tx) {
  // Children first: orders reference zones and slots.
  for (const table of ["orders", "messages", "products", "categories", "delivery_zones"]) {
    await tx.query(`delete from ${table} where is_sample`);
  }
}

async function seedCatalogue(tx: Tx) {
  const catId = new Map<string, string>();
  for (const [i, c] of categories.entries()) {
    const { rows } = await tx.query<{ id: string }>(
      "insert into categories (slug, name, sort_order, is_sample) values ($1, $2, $3, true) returning id",
      [c.slug, c.name, i],
    );
    catId.set(c.slug, rows[0].id);
  }

  for (const p of products) {
    const categoryId = catId.get(p.category);
    if (!categoryId) throw new Error(`Unknown category "${p.category}" for ${p.slug}`);
    const { rows } = await tx.query<{ id: string }>(
      `insert into products (slug, name, category_id, origin, channel, tags, description,
         storage_tips, season_months, featured, is_sample)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true) returning id`,
      [
        p.slug,
        p.name,
        categoryId,
        p.origin,
        p.channel ?? "both",
        p.tags ?? [],
        p.description,
        p.storageTips ?? null,
        p.seasonMonths ?? [],
        p.featured ?? false,
      ],
    );
    for (const [sortOrder, pack] of p.packs.entries()) {
      // Counted packs and price-less packs are worked out by a database trigger.
      await tx.query(
        `insert into product_packs (product_id, label, weight_g, weight_is_approx, price,
           compare_at_price, track_stock, stock_qty, availability, sort_order)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          rows[0].id,
          pack.label,
          pack.weightGrams,
          pack.approx ?? false,
          pack.price,
          pack.compareAt ?? null,
          pack.stock !== undefined,
          pack.stock ?? null,
          pack.price === null ? "coming-soon" : (pack.availability ?? "in-stock"),
          sortOrder,
        ],
      );
    }
  }
  console.log(`✔ ${categories.length} categories, ${products.length} products`);
}

async function seedDelivery(tx: Tx) {
  for (const [i, z] of zones.entries()) {
    const { rows } = await tx.query<{ id: string }>(
      `insert into delivery_zones (name, fee, min_order, free_over, days, active, sort_order, is_sample)
       values ($1, $2, $3, $4, $5, $6, $7, true) returning id`,
      [z.name, z.fee, z.minOrder, z.freeOver ?? null, z.days, z.active ?? true, i],
    );
    for (const [sortOrder, s] of z.slots.entries()) {
      await tx.query(
        `insert into delivery_slots (zone_id, label, start_time, end_time, cutoff_hours, sort_order)
         values ($1, $2, $3, $4, $5, $6)`,
        [rows[0].id, s.label, s.start, s.end, s.cutoffHours, sortOrder],
      );
    }
  }
  console.log(`✔ ${zones.length} delivery areas`);
}

async function seedMessages(tx: Tx) {
  for (const m of messages) {
    await tx.query(
      `insert into messages (ref_no, topic, name, phone, email, body, status, is_sample)
       values (next_message_ref(), $1, $2, $3, $4, $5, $6, true)`,
      [m.topic, m.name, m.phone ?? null, m.email ?? null, m.body, m.status ?? "new"],
    );
  }
  console.log(`✔ ${messages.length} messages`);
}

const STATUS_FLOW = {
  delivery: ["placed", "confirmed", "packed", "out-for-delivery", "delivered"],
  pickup: ["placed", "confirmed", "packed", "ready-for-pickup", "picked-up"],
} as const;

async function seedOrders(tx: Tx) {
  const { rows: packs } = await tx.query<{
    id: string;
    label: string;
    price: number;
    product_id: string;
    product_name: string;
  }>(
    `select pk.id, pk.label, pk.price, p.id as product_id, p.name as product_name
     from product_packs pk join products p on p.id = pk.product_id
     where pk.price is not null and pk.availability <> 'out' and p.is_sample and p.channel <> 'store'
     order by pk.id`,
  );
  const { rows: zoneRows } = await tx.query<{
    id: string;
    name: string;
    fee: number;
    free_over: number | null;
    slots: { id: string; label: string }[];
  }>(
    `select z.id, z.name, z.fee, z.free_over,
       (select json_agg(json_build_object('id', s.id, 'label', s.label) order by s.sort_order)
        from delivery_slots s where s.zone_id = z.id) as slots
     from delivery_zones z where z.is_sample and z.name = 'Bentota'`,
  );
  const zone = zoneRows[0];

  // 12 orders: every status, delivery and pickup, every payment method.
  const plans = [
    ...STATUS_FLOW.delivery.map((s) => ({ method: "delivery" as const, status: s as string })),
    ...STATUS_FLOW.pickup.map((s) => ({ method: "pickup" as const, status: s as string })),
    { method: "delivery" as const, status: "cancelled" },
    { method: "pickup" as const, status: "placed" },
  ];

  for (const [i, plan] of plans.entries()) {
    const lines = [0, 1, 2].slice(0, (i % 3) + 1).map((k) => {
      const pack = packs[(i * 5 + k * 7) % packs.length];
      const quantity = (k % 2) + 1;
      return {
        ref_id: pack.product_id,
        pack_id: pack.id,
        name: pack.product_name,
        pack_label: pack.label,
        unit_price: pack.price,
        quantity,
        line_total: pack.price * quantity,
      };
    });
    const subtotal = lines.reduce((sum, l) => sum + l.line_total, 0);
    const isDelivery = plan.method === "delivery";
    const deliveryFee =
      isDelivery && !(zone.free_over && subtotal >= zone.free_over) ? zone.fee : 0;
    const payment = i % 2 ? "bank-transfer" : isDelivery ? "cod" : "pay-at-pickup";
    const slot = zone.slots[i % zone.slots.length];

    const { rows } = await tx.query<{ id: string }>(
      `insert into orders (order_no, idempotency_key, status, customer_name, customer_phone,
         fulfilment_method, fulfilment_date, zone_id, zone_name, address, slot_id, slot_label,
         pickup_time, subtotal, delivery_fee, total, payment_method, payment_status, is_sample)
       values (next_order_no('BFF'), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14,
         $15, $16, $17, true)
       returning id`,
      [
        `seed-${i}-${randomUUID()}`,
        plan.status,
        `Test Customer ${i + 1}`,
        `+9477${String(1000000 + i).padStart(7, "0")}`,
        plan.method,
        colomboDate(i % 4),
        isDelivery ? zone.id : null,
        isDelivery ? zone.name : null,
        isDelivery ? `${i + 1} Sample Road, Bentota` : null,
        isDelivery ? slot.id : null,
        isDelivery ? slot.label : null,
        isDelivery ? null : "16:30",
        subtotal,
        deliveryFee,
        subtotal + deliveryFee,
        payment,
        ["delivered", "picked-up"].includes(plan.status) ? "paid" : "pending",
      ],
    );
    for (const l of lines) {
      await tx.query(
        `insert into order_items (order_id, kind, ref_id, pack_id, name, pack_label, unit_price, quantity, line_total)
         values ($1, 'product', $2, $3, $4, $5, $6, $7, $8)`,
        [
          rows[0].id,
          l.ref_id,
          l.pack_id,
          l.name,
          l.pack_label,
          l.unit_price,
          l.quantity,
          l.line_total,
        ],
      );
    }
    const flow = STATUS_FLOW[plan.method] as readonly string[];
    const history =
      plan.status === "cancelled"
        ? ["placed", "cancelled"]
        : flow.slice(0, flow.indexOf(plan.status) + 1);
    for (const [k, status] of history.entries()) {
      await tx.query(
        `insert into order_status_history (order_id, status, at, note)
         values ($1, $2, now() - make_interval(hours => $3), $4)`,
        [
          rows[0].id,
          status,
          history.length - k,
          status === "cancelled" ? "Customer asked to cancel (sample)" : null,
        ],
      );
    }
  }
  console.log(`✔ ${plans.length} orders`);
}

async function seedAdmin(tx: Tx) {
  const email = process.env.SEED_ADMIN_EMAIL?.toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) return;
  await tx.query(
    `insert into users (email, name, role, password_hash) values ($1, 'Seed admin', 'admin', $2)
     on conflict (email) do update set password_hash = excluded.password_hash, role = 'admin'`,
    [email, await hashPassword(password)],
  );
  console.log(`✔ admin login: ${email}`);
}

try {
  await migrate(db);
  await transaction(db, async (tx) => {
    await clearSampleData(tx);
    await seedCatalogue(tx);
    await seedDelivery(tx);
    await seedMessages(tx);
    await seedOrders(tx);
    await seedAdmin(tx);
  });
  console.log("Done.");
} catch (error) {
  console.error(`✖ ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await db.end();
}
