import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { PG, pgCode, transaction } from "../../db.ts";
import {
  categorySchema,
  imageAltSchema,
  productSchema,
  slugify,
} from "../../domain/product-schemas.ts";
import type { Availability } from "../../domain/types.ts";
import { ApiError, badRequest, conflict, notFound, parseOr400 } from "../../errors.ts";

export const MAX_PRODUCT_IMAGES = 8;
const PHOTO_TYPES: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/avif": "avif",
};
const uuid = z.uuid();
const assertId = (id: string, message: string) => {
  if (!uuid.safeParse(id).success) throw notFound(message);
};

// ---------------------------------------------------------------------------
// Admin product shape (camelCase, every pack and photo, hidden ones too)
// ---------------------------------------------------------------------------
const ADMIN_PRODUCT_SQL = `
  select p.id, p.slug, p.name, p.category_id, p.origin, p.channel, p.tags, p.description,
         p.origin_story, p.storage_tips, p.nutrition, p.season_months, p.featured, p.active,
         p.archived_at, p.is_sample, p.updated_at, c.name as category_name,
         coalesce((
           select json_agg(json_build_object(
             'id', pk.id, 'label', pk.label, 'weightGrams', pk.weight_g,
             'weightIsApprox', pk.weight_is_approx, 'price', pk.price,
             'compareAtPrice', pk.compare_at_price, 'trackStock', pk.track_stock,
             'stockQty', pk.stock_qty, 'availability', pk.availability, 'active', pk.active,
             'sortOrder', pk.sort_order) order by pk.sort_order)
           from product_packs pk where pk.product_id = p.id
         ), '[]') as packs,
         coalesce((
           select json_agg(json_build_object('id', i.id, 'path', i.path, 'alt', i.alt,
             'sortOrder', i.sort_order) order by i.sort_order, i.created_at)
           from product_images i where i.product_id = p.id
         ), '[]') as images
  from products p
  left join categories c on c.id = p.category_id`;

type AdminProductRow = {
  id: string;
  slug: string;
  name: string;
  category_id: string;
  origin: "imported" | "local";
  channel: "online" | "store" | "both";
  tags: string[];
  description: string;
  origin_story: string | null;
  storage_tips: string | null;
  nutrition: string[];
  season_months: number[];
  featured: boolean;
  active: boolean;
  archived_at: Date | null;
  is_sample: boolean;
  updated_at: Date;
  category_name: string | null;
  packs: unknown[];
  images: unknown[];
};

function toAdminProduct(r: AdminProductRow) {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    categoryId: r.category_id,
    categoryName: r.category_name ?? "",
    origin: r.origin,
    channel: r.channel,
    tags: r.tags,
    description: r.description,
    originStory: r.origin_story ?? "",
    storageTips: r.storage_tips ?? "",
    nutrition: r.nutrition,
    seasonMonths: r.season_months,
    featured: r.featured,
    active: r.active,
    archivedAt: r.archived_at,
    isSample: r.is_sample,
    updatedAt: r.updated_at,
    packs: r.packs,
    images: r.images,
  };
}

/** Products, packs, photos and fruit types. Admins and Managers. */
export async function adminProductRoutes(app: FastifyInstance) {
  const { db, storage } = app.deps;

  // ---------------------------------------------------------------------------
  // Products
  // ---------------------------------------------------------------------------
  app.get<{ Querystring: { q?: string; categoryId?: string; status?: string } }>(
    "/products",
    async (request) => {
      const { q, categoryId } = request.query;
      const status = ["live", "hidden", "archived", "all"].includes(request.query.status ?? "")
        ? request.query.status
        : "live";
      const where: string[] = [];
      const params: unknown[] = [];
      if (status === "live") where.push("p.active and p.archived_at is null");
      if (status === "hidden") where.push("not p.active and p.archived_at is null");
      if (status === "archived") where.push("p.archived_at is not null");
      if (categoryId && uuid.safeParse(categoryId).success) {
        params.push(categoryId);
        where.push(`p.category_id = $${params.length}`);
      }
      const text = q?.replace(/[%_\\]/g, " ").trim();
      if (text) {
        params.push(`%${text}%`);
        where.push(`(p.name ilike $${params.length} or p.slug ilike $${params.length})`);
      }
      const { rows } = await db.query<AdminProductRow>(
        `${ADMIN_PRODUCT_SQL} ${where.length ? `where ${where.join(" and ")}` : ""} order by p.name`,
        params,
      );
      return { products: rows.map(toAdminProduct) };
    },
  );

  app.get<{ Params: { id: string } }>("/products/:id", async (request) => {
    assertId(request.params.id, "Product not found.");
    const { rows } = await db.query<AdminProductRow>(`${ADMIN_PRODUCT_SQL} where p.id = $1`, [
      request.params.id,
    ]);
    if (!rows[0]) throw notFound("Product not found.");
    return { product: toAdminProduct(rows[0]) };
  });

  /** Create (no id) or update a product and its packs, in one transaction. */
  async function saveProduct(productId: string | null, input: unknown): Promise<string> {
    const p = parseOr400(productSchema, input);
    try {
      return await transaction(db, async (tx) => {
        const values = [
          p.name,
          p.slug,
          p.categoryId,
          p.origin,
          p.channel,
          p.tags,
          p.description,
          p.originStory || null,
          p.storageTips || null,
          p.nutrition,
          p.seasonMonths,
          p.featured,
          p.active,
        ];
        let id: string;
        if (productId) {
          // Saved by staff = real content (no longer sample data).
          const { rows } = await tx.query<{ id: string }>(
            `update products set name = $1, slug = $2, category_id = $3, origin = $4, channel = $5,
               tags = $6, description = $7, origin_story = $8, storage_tips = $9, nutrition = $10,
               season_months = $11, featured = $12, active = $13, is_sample = false
             where id = $14 returning id`,
            [...values, productId],
          );
          if (!rows[0]) throw notFound("Product not found.");
          id = rows[0].id;
        } else {
          const { rows } = await tx.query<{ id: string }>(
            `insert into products (name, slug, category_id, origin, channel, tags, description,
               origin_story, storage_tips, nutrition, season_months, featured, active)
             values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) returning id`,
            values,
          );
          id = rows[0].id;
        }

        // Packs: delete removed ones, then update existing and add new ones.
        const keepIds = p.packs.flatMap((pack) => (pack.id ? [pack.id] : []));
        if (productId) {
          await tx.query(
            "delete from product_packs where product_id = $1 and not (id = any($2::uuid[]))",
            [id, keepIds],
          );
        }
        for (const [sortOrder, pack] of p.packs.entries()) {
          const packValues = [
            pack.label,
            pack.weightGrams,
            pack.weightIsApprox,
            pack.price,
            pack.compareAtPrice,
            pack.trackStock,
            pack.stockQty,
            pack.availability,
            pack.active,
            sortOrder,
          ];
          if (pack.id) {
            await tx.query(
              `update product_packs set label = $1, weight_g = $2, weight_is_approx = $3, price = $4,
                 compare_at_price = $5, track_stock = $6, stock_qty = $7, availability = $8,
                 active = $9, sort_order = $10
               where id = $11 and product_id = $12`,
              [...packValues, pack.id, id],
            );
          } else {
            await tx.query(
              `insert into product_packs (label, weight_g, weight_is_approx, price, compare_at_price,
                 track_stock, stock_qty, availability, active, sort_order, product_id)
               values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
              [...packValues, id],
            );
          }
        }
        return id;
      });
    } catch (error) {
      if (pgCode(error) === PG.UNIQUE_VIOLATION) {
        throw conflict("Another product already uses this web address.", {
          slug: "Already used by another product",
        });
      }
      if (pgCode(error) === PG.FK_VIOLATION) {
        throw badRequest("Choose a fruit type.", { categoryId: "Choose a fruit type" });
      }
      throw error;
    }
  }

  app.post("/products", async (request, reply) => {
    const id = await saveProduct(null, request.body);
    return reply.status(201).send({ id, message: "Product saved." });
  });

  app.put<{ Params: { id: string } }>("/products/:id", async (request) => {
    assertId(request.params.id, "Unknown product.");
    const id = await saveProduct(request.params.id, request.body);
    return { id, message: "Product saved." };
  });

  app.post<{ Params: { id: string } }>("/products/:id/archive", async (request) => {
    assertId(request.params.id, "Unknown product.");
    const { archived } = parseOr400(z.object({ archived: z.boolean() }), request.body);
    const { rowCount } = await db.query("update products set archived_at = $1 where id = $2", [
      archived ? new Date() : null,
      request.params.id,
    ]);
    if (!rowCount) throw notFound("Product not found.");
    return {
      message: archived ? "Product archived. It is hidden from the shop." : "Product restored.",
    };
  });

  /** Permanently deletes an archived product, its packs, photo rows and photo files. */
  app.delete<{ Params: { id: string } }>("/products/:id", async (request) => {
    assertId(request.params.id, "Unknown product.");
    const { rows } = await db.query<{ archived_at: Date | null; paths: string[] }>(
      `select archived_at, coalesce((select array_agg(path) from product_images where product_id = p.id), '{}') as paths
       from products p where id = $1`,
      [request.params.id],
    );
    const product = rows[0];
    if (!product) throw notFound("Product not found.");
    if (!product.archived_at) {
      throw new ApiError(409, "NOT_ARCHIVED", "Archive the product before deleting it.");
    }
    await db.query("delete from products where id = $1", [request.params.id]);
    await storage.delete(product.paths).catch((error) => {
      request.log.error({ err: error, paths: product.paths }, "photo files not removed");
    });
    return { message: "Product deleted." };
  });

  /** Copies a product and its packs (not photos) as a hidden draft. */
  app.post<{ Params: { id: string } }>("/products/:id/duplicate", async (request, reply) => {
    assertId(request.params.id, "Unknown product.");
    const src = (
      await db.query<Record<string, unknown> & { slug: string; name: string }>(
        "select * from products where id = $1",
        [request.params.id],
      )
    ).rows[0];
    if (!src) throw notFound("Product not found.");

    for (let n = 1; n <= 20; n++) {
      const slug = `${src.slug}-copy${n > 1 ? `-${n}` : ""}`.slice(0, 60);
      try {
        const id = await transaction(db, async (tx) => {
          const { rows } = await tx.query<{ id: string }>(
            `insert into products (slug, name, category_id, origin, channel, tags, description,
               origin_story, storage_tips, nutrition, season_months, featured, active)
             select $1, left($2 || ' (copy)', 80), category_id, origin, channel, tags, description,
               origin_story, storage_tips, nutrition, season_months, false, false
             from products where id = $3
             returning id`,
            [slug, src.name, request.params.id],
          );
          await tx.query(
            `insert into product_packs (product_id, label, weight_g, weight_is_approx, price,
               compare_at_price, track_stock, stock_qty, availability, sort_order, active)
             select $1, label, weight_g, weight_is_approx, price, compare_at_price, track_stock,
               stock_qty, availability, sort_order, active
             from product_packs where product_id = $2`,
            [rows[0].id, request.params.id],
          );
          return rows[0].id;
        });
        return reply
          .status(201)
          .send({ id, message: "Copy created. It is hidden until you make it active." });
      } catch (error) {
        if (pgCode(error) === PG.UNIQUE_VIOLATION) continue;
        throw error;
      }
    }
    throw conflict("Could not find a free web address for the copy.");
  });

  // ---------------------------------------------------------------------------
  // Quick availability and stock changes from the product list
  // ---------------------------------------------------------------------------
  app.patch<{ Params: { id: string } }>("/packs/:id/availability", async (request) => {
    assertId(request.params.id, "Invalid change.");
    const body = z
      .object({ availability: z.enum(["in-stock", "low", "out"]) })
      .safeParse(request.body);
    if (!body.success) throw badRequest("Invalid change.");
    const { rowCount } = await db.query(
      `update product_packs set availability = $1
       where id = $2 and not track_stock and price is not null`,
      [body.data.availability satisfies Availability, request.params.id],
    );
    if (!rowCount) throw badRequest("Could not change availability.");
    return { message: "Availability updated." };
  });

  app.patch<{ Params: { id: string } }>("/packs/:id/stock", async (request) => {
    assertId(request.params.id, "Invalid change.");
    const body = z
      .object({ stockQty: z.number().int().min(0).max(100_000) })
      .safeParse(request.body);
    if (!body.success) throw badRequest("Enter a whole number, 0 or more.");
    const { rowCount } = await db.query(
      "update product_packs set stock_qty = $1 where id = $2 and track_stock",
      [body.data.stockQty, request.params.id],
    );
    if (!rowCount) throw badRequest("Could not change the stock.");
    return { message: "Stock updated." };
  });

  // ---------------------------------------------------------------------------
  // Photos (multipart upload: "file" + "alt")
  // ---------------------------------------------------------------------------
  app.post<{ Params: { id: string } }>("/products/:id/images", async (request, reply) => {
    const productId = request.params.id;
    assertId(productId, "Invalid photo.");
    const file = await request.file();
    if (!file) throw badRequest("Choose a photo to upload.");
    const ext = PHOTO_TYPES[file.mimetype];
    if (!ext) throw badRequest("Upload a WebP, JPEG, PNG or AVIF photo.");
    const body = await file.toBuffer(); // throws 413 above 5 MB
    const altField = file.fields.alt;
    const altValue = altField && "value" in altField ? String(altField.value) : "";
    const alt = imageAltSchema.safeParse(altValue);
    if (!alt.success) throw badRequest(alt.error.issues[0].message);

    const { rows } = await db.query<{ exists: boolean; count: number }>(
      `select exists (select 1 from products where id = $1) as exists,
              (select count(*) from product_images where product_id = $1) as count`,
      [productId],
    );
    if (!rows[0].exists) throw notFound("Product not found.");
    if (rows[0].count >= MAX_PRODUCT_IMAGES) {
      throw badRequest(`Up to ${MAX_PRODUCT_IMAGES} photos per product.`);
    }

    const path = `products/${productId}/${randomUUID()}.${ext}`;
    await storage.put(path, body, file.mimetype);
    try {
      const inserted = await db.query<{ id: string }>(
        "insert into product_images (product_id, path, alt, sort_order) values ($1, $2, $3, $4) returning id",
        [productId, path, alt.data, rows[0].count],
      );
      return reply.status(201).send({ id: inserted.rows[0].id, path, message: "Photo added." });
    } catch (error) {
      await storage.delete([path]);
      throw error;
    }
  });

  app.patch<{ Params: { id: string } }>("/images/:id", async (request) => {
    assertId(request.params.id, "Invalid photo.");
    const alt = imageAltSchema.safeParse((request.body as { alt?: unknown } | undefined)?.alt);
    if (!alt.success) throw badRequest(alt.error.issues[0].message);
    const { rowCount } = await db.query("update product_images set alt = $1 where id = $2", [
      alt.data,
      request.params.id,
    ]);
    if (!rowCount) throw notFound("Photo not found.");
    return { message: "Photo description saved." };
  });

  /** Moves a photo one place left (-1) or right (+1). The first photo is the main one. */
  app.post<{ Params: { id: string } }>("/images/:id/move", async (request) => {
    assertId(request.params.id, "Invalid photo.");
    const { direction } = parseOr400(
      z.object({ direction: z.union([z.literal(-1), z.literal(1)]) }),
      request.body,
    );
    await transaction(db, async (tx) => {
      const image = (
        await tx.query<{ product_id: string }>(
          "select product_id from product_images where id = $1",
          [request.params.id],
        )
      ).rows[0];
      if (!image) throw notFound("Photo not found.");
      const ids = (
        await tx.query<{ id: string }>(
          "select id from product_images where product_id = $1 order by sort_order, created_at for update",
          [image.product_id],
        )
      ).rows.map((r) => r.id);
      const from = ids.indexOf(request.params.id);
      const to = from + direction;
      if (to < 0 || to >= ids.length) return;
      [ids[from], ids[to]] = [ids[to], ids[from]];
      await tx.query(
        `update product_images i set sort_order = o.pos - 1
         from unnest($1::uuid[]) with ordinality as o(id, pos) where i.id = o.id`,
        [ids],
      );
    });
    return { message: "Photo order saved." };
  });

  app.delete<{ Params: { id: string } }>("/images/:id", async (request) => {
    assertId(request.params.id, "Invalid photo.");
    const { rows } = await db.query<{ path: string }>(
      "delete from product_images where id = $1 returning path",
      [request.params.id],
    );
    if (!rows[0]) throw notFound("Could not delete the photo.");
    await storage.delete([rows[0].path]).catch((error) => {
      request.log.error({ err: error, path: rows[0].path }, "photo file not removed");
    });
    return { message: "Photo deleted." };
  });

  // ---------------------------------------------------------------------------
  // Fruit types (categories)
  // ---------------------------------------------------------------------------
  app.get("/categories", async () => {
    const { rows } = await db.query<{
      id: string;
      slug: string;
      name: string;
      sort_order: number;
      product_count: number;
    }>(
      `select c.id, c.slug, c.name, c.sort_order,
              (select count(*) from products p where p.category_id = c.id) as product_count
       from categories c order by c.sort_order, c.name`,
    );
    return {
      categories: rows.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        sortOrder: c.sort_order,
        productCount: c.product_count,
      })),
    };
  });

  async function saveCategory(categoryId: string | null, body: unknown) {
    const input = (body ?? {}) as { name?: string; slug?: string };
    const data = parseOr400(categorySchema, {
      name: input.name,
      slug: input.slug || slugify(input.name ?? ""),
    });
    try {
      if (categoryId) {
        const { rowCount } = await db.query(
          "update categories set name = $1, slug = $2, is_sample = false where id = $3",
          [data.name, data.slug, categoryId],
        );
        if (!rowCount) throw notFound("Unknown fruit type.");
      } else {
        await db.query(
          `insert into categories (name, slug, sort_order)
           values ($1, $2, coalesce((select max(sort_order) + 1 from categories), 0))`,
          [data.name, data.slug],
        );
      }
    } catch (error) {
      if (pgCode(error) === PG.UNIQUE_VIOLATION) {
        throw conflict("That web address is already used.", { slug: "Already used" });
      }
      throw error;
    }
  }

  app.post("/categories", async (request, reply) => {
    await saveCategory(null, request.body);
    return reply.status(201).send({ message: "Fruit type added." });
  });

  app.put<{ Params: { id: string } }>("/categories/:id", async (request) => {
    assertId(request.params.id, "Unknown fruit type.");
    await saveCategory(request.params.id, request.body);
    return { message: "Fruit type saved." };
  });

  app.delete<{ Params: { id: string } }>("/categories/:id", async (request) => {
    assertId(request.params.id, "Unknown fruit type.");
    try {
      const { rowCount } = await db.query("delete from categories where id = $1", [
        request.params.id,
      ]);
      if (!rowCount) throw notFound("Unknown fruit type.");
    } catch (error) {
      if (pgCode(error) === PG.FK_VIOLATION) {
        throw conflict("Move or delete the products in this fruit type first.");
      }
      throw error;
    }
    return { message: "Fruit type deleted." };
  });

  app.post<{ Params: { id: string } }>("/categories/:id/move", async (request) => {
    assertId(request.params.id, "Unknown fruit type.");
    const { direction } = parseOr400(
      z.object({ direction: z.union([z.literal(-1), z.literal(1)]) }),
      request.body,
    );
    await transaction(db, async (tx) => {
      const ids = (
        await tx.query<{ id: string }>(
          "select id from categories order by sort_order, name for update",
        )
      ).rows.map((r) => r.id);
      const from = ids.indexOf(request.params.id);
      if (from < 0) throw notFound("Unknown fruit type.");
      const to = from + direction;
      if (to < 0 || to >= ids.length) return;
      [ids[from], ids[to]] = [ids[to], ids[from]];
      await tx.query(
        `update categories c set sort_order = o.pos - 1
         from unnest($1::uuid[]) with ordinality as o(id, pos) where c.id = o.id`,
        [ids],
      );
    });
    return { message: "Order saved." };
  });
}
