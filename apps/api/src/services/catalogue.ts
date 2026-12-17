import type { Queryable } from "../db.ts";
import {
  type PolicySlug,
  type Settings,
  hoursSchema,
  ordersSchema,
  paymentSchema,
  storeSchema,
} from "../domain/settings-schemas.ts";
import type { Availability, Product } from "../domain/types.ts";

/**
 * Public reads used by the shop and by order checks. Visitors only ever see
 * active, not archived products, active packs, and active delivery areas.
 */

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------
type ProductRow = {
  id: string;
  slug: string;
  name: string;
  origin: Product["origin"];
  tags: string[];
  channel: Product["channel"];
  description: string;
  origin_story: string | null;
  storage_tips: string | null;
  nutrition: string[];
  season_months: number[];
  featured: boolean;
  category: { id: string; slug: string; name: string; sort_order: number };
  packs: {
    id: string;
    product_id: string;
    label: string;
    weight_g: number;
    weight_is_approx: boolean;
    price: number | null;
    compare_at_price: number | null;
    track_stock: boolean;
    stock_qty: number | null;
    availability: Availability;
    sort_order: number;
  }[];
  images: { path: string; alt: string; sort_order: number }[];
};

const VISIBLE_PRODUCTS_SQL = `
  select p.id, p.slug, p.name, p.origin, p.tags, p.channel, p.description, p.origin_story,
         p.storage_tips, p.nutrition, p.season_months, p.featured,
         json_build_object('id', c.id, 'slug', c.slug, 'name', c.name, 'sort_order', c.sort_order) as category,
         coalesce((
           select json_agg(json_build_object(
             'id', pk.id, 'product_id', pk.product_id, 'label', pk.label, 'weight_g', pk.weight_g,
             'weight_is_approx', pk.weight_is_approx, 'price', pk.price,
             'compare_at_price', pk.compare_at_price, 'track_stock', pk.track_stock,
             'stock_qty', pk.stock_qty, 'availability', pk.availability, 'sort_order', pk.sort_order)
             order by pk.sort_order)
           from product_packs pk where pk.product_id = p.id and pk.active
         ), '[]') as packs,
         coalesce((
           select json_agg(json_build_object('path', i.path, 'alt', i.alt, 'sort_order', i.sort_order)
             order by i.sort_order, i.created_at)
           from product_images i where i.product_id = p.id
         ), '[]') as images
  from products p
  join categories c on c.id = p.category_id
  where p.active and p.archived_at is null`;

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: { id: row.category.id, slug: row.category.slug, name: row.category.name },
    origin: row.origin,
    tags: row.tags,
    channel: row.channel,
    description: row.description,
    originStory: row.origin_story ?? undefined,
    storageTips: row.storage_tips ?? undefined,
    nutrition: row.nutrition,
    seasonMonths: row.season_months,
    featured: row.featured,
    packs: row.packs.map((p) => ({
      id: p.id,
      productId: p.product_id,
      label: p.label,
      weightGrams: p.weight_g,
      weightIsApprox: p.weight_is_approx,
      price: p.price,
      compareAtPrice: p.compare_at_price ?? undefined,
      trackStock: p.track_stock,
      stockQty: p.stock_qty ?? undefined,
      availability: p.availability,
      sortOrder: p.sort_order,
    })),
    images: row.images.map((i) => ({ path: i.path, alt: i.alt, sortOrder: i.sort_order })),
  };
}

/** All visible products with at least one active pack, by fruit type then name. */
export async function listVisibleProducts(db: Queryable): Promise<Product[]> {
  const { rows } = await db.query<ProductRow>(VISIBLE_PRODUCTS_SQL);
  return rows
    .sort((a, b) => a.category.sort_order - b.category.sort_order || a.name.localeCompare(b.name))
    .map(toProduct)
    .filter((p) => p.packs.length > 0);
}

export async function getVisibleProduct(db: Queryable, slug: string): Promise<Product | null> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null;
  const { rows } = await db.query<ProductRow>(`${VISIBLE_PRODUCTS_SQL} and p.slug = $1`, [slug]);
  if (!rows[0]) return null;
  const product = toProduct(rows[0]);
  return product.packs.length > 0 ? product : null;
}

// ---------------------------------------------------------------------------
// Delivery areas
// ---------------------------------------------------------------------------
export interface DeliveryArea {
  id: string;
  name: string;
  fee: number;
  minOrder: number;
  freeOver: number | null;
  /** 0 = Sunday */
  days: number[];
  slots: { id: string; label: string; start: string; end: string; cutoffHours: number }[];
}

export async function listDeliveryAreas(db: Queryable): Promise<DeliveryArea[]> {
  const { rows } = await db.query<{
    id: string;
    name: string;
    fee: number;
    min_order: number;
    free_over: number | null;
    days: number[];
    slots: {
      id: string;
      label: string;
      start_time: string;
      end_time: string;
      cutoff_hours: number;
    }[];
  }>(`
    select z.id, z.name, z.fee, z.min_order, z.free_over, z.days,
           coalesce((
             select json_agg(json_build_object('id', s.id, 'label', s.label,
               'start_time', s.start_time, 'end_time', s.end_time, 'cutoff_hours', s.cutoff_hours)
               order by s.sort_order)
             from delivery_slots s where s.zone_id = z.id and s.active
           ), '[]') as slots
    from delivery_zones z
    where z.active
    order by z.sort_order, z.name`);
  return rows.map((z) => ({
    id: z.id,
    name: z.name,
    fee: z.fee,
    minOrder: z.min_order,
    freeOver: z.free_over,
    days: z.days,
    slots: z.slots.map((s) => ({
      id: s.id,
      label: s.label,
      start: s.start_time.slice(0, 5),
      end: s.end_time.slice(0, 5),
      cutoffHours: s.cutoff_hours,
    })),
  }));
}

// ---------------------------------------------------------------------------
// Settings and policies
// ---------------------------------------------------------------------------
/** Used when a settings row is missing or invalid, so the site never breaks. */
export const DEFAULT_SETTINGS: Settings = {
  store: {
    name: "Benthota Fresh Fruits",
    tagline: "Fresh local and imported fruit, delivered in and around Bentota, Sri Lanka.",
    phones: [],
    whatsapp: "",
    email: "",
    address: "",
    mapUrl: "",
    facebook: "",
    instagram: "",
    tiktok: "",
  },
  hours: {
    weekly: [0, 1, 2, 3, 4, 5, 6].map((day) => ({
      day,
      open: "08:00",
      close: "20:00",
      closed: false,
    })),
    closedDates: [],
  },
  payment: { cod: true, payAtPickup: true, bankTransfer: false, bankDetails: "" },
  orders: {
    lowStockLimit: 5,
    maxQtyPerLine: 10,
    bookingDaysAhead: 7,
    pickupEnabled: true,
    pickupLeadMinutes: 120,
    orderEmail: "",
  },
};

const parsers = {
  store: storeSchema,
  hours: hoursSchema,
  payment: paymentSchema,
  orders: ordersSchema,
} as const;

export function parseSettings(rows: { key: string; value: unknown }[]): Settings {
  const out = structuredClone(DEFAULT_SETTINGS) as Settings;
  for (const row of rows) {
    if (!(row.key in parsers)) continue;
    const key = row.key as keyof Settings;
    const parsed = parsers[key].safeParse(row.value);
    if (parsed.success) (out as Record<keyof Settings, unknown>)[key] = parsed.data;
  }
  return out;
}

export async function settingsRows(db: Queryable): Promise<{ key: string; value: unknown }[]> {
  const { rows } = await db.query<{ key: string; value: unknown }>(
    "select key, value from settings order by key",
  );
  return rows;
}

export async function loadSettings(db: Queryable): Promise<Settings> {
  return parseSettings(await settingsRows(db));
}

export async function getPolicy(db: Queryable, slug: PolicySlug) {
  const { rows } = await db.query<{
    slug: PolicySlug;
    title: string;
    body: string;
    is_template: boolean;
    updated_at: Date;
  }>("select slug, title, body, is_template, updated_at from policies where slug = $1", [slug]);
  return rows[0] ?? null;
}
