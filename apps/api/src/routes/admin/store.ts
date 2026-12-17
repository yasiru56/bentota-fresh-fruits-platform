import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { PG, pgCode, transaction } from "../../db.ts";
import { zoneSchema } from "../../domain/delivery-schemas.ts";
import {
  POLICY_SLUGS,
  type PolicySlug,
  type SettingsKey,
  policySchema,
  settingsSchemas,
} from "../../domain/settings-schemas.ts";
import { badRequest, conflict, notFound, parseOr400 } from "../../errors.ts";
import { settingsRows } from "../../services/catalogue.ts";

const uuid = z.uuid();
const LABELS: Record<SettingsKey, string> = {
  store: "Shop details",
  hours: "Opening hours",
  payment: "Payment options",
  orders: "Order rules",
};

type ZoneRow = {
  id: string;
  name: string;
  fee: number;
  min_order: number;
  free_over: number | null;
  days: number[];
  active: boolean;
  slots: {
    id: string;
    label: string;
    start_time: string;
    end_time: string;
    cutoff_hours: number;
    active: boolean;
  }[];
};

const ZONE_SQL = `
  select z.id, z.name, z.fee, z.min_order, z.free_over, z.days, z.active,
         coalesce((
           select json_agg(json_build_object('id', s.id, 'label', s.label, 'start_time', s.start_time,
             'end_time', s.end_time, 'cutoff_hours', s.cutoff_hours, 'active', s.active)
             order by s.sort_order)
           from delivery_slots s where s.zone_id = z.id
         ), '[]') as slots
  from delivery_zones z`;

function toZone(r: ZoneRow) {
  return {
    id: r.id,
    name: r.name,
    fee: r.fee,
    minOrder: r.min_order,
    freeOver: r.free_over,
    days: r.days,
    active: r.active,
    slots: r.slots.map((s) => ({
      id: s.id,
      label: s.label,
      start: s.start_time.slice(0, 5),
      end: s.end_time.slice(0, 5),
      cutoffHours: s.cutoff_hours,
      active: s.active,
    })),
  };
}

/**
 * Delivery areas, settings and policies. Everyone on the staff can read them;
 * only Admins can change them.
 */
export async function adminStoreRoutes(app: FastifyInstance) {
  const { db } = app.deps;
  const adminOnly = { preHandler: app.requireAdmin };

  // ---------------------------------------------------------------------------
  // Delivery areas
  // ---------------------------------------------------------------------------
  app.get("/delivery-zones", async () => {
    const { rows } = await db.query<ZoneRow>(`${ZONE_SQL} order by z.sort_order, z.name`);
    return { zones: rows.map(toZone) };
  });

  app.get<{ Params: { id: string } }>("/delivery-zones/:id", async (request) => {
    if (!uuid.safeParse(request.params.id).success) throw notFound("Unknown area.");
    const { rows } = await db.query<ZoneRow>(`${ZONE_SQL} where z.id = $1`, [request.params.id]);
    if (!rows[0]) throw notFound("Unknown area.");
    return { zone: toZone(rows[0]) };
  });

  async function saveZone(zoneId: string | null, input: unknown): Promise<string> {
    const z0 = parseOr400(zoneSchema, input);
    try {
      return await transaction(db, async (tx) => {
        const values = [
          z0.name,
          z0.fee,
          z0.minOrder,
          z0.freeOver,
          [...new Set(z0.days)].sort(),
          z0.active,
        ];
        let id: string;
        if (zoneId) {
          // Saved by an Admin = real fee (clears the placeholder flag).
          const { rows } = await tx.query<{ id: string }>(
            `update delivery_zones set name = $1, fee = $2, min_order = $3, free_over = $4,
               days = $5, active = $6, is_sample = false
             where id = $7 returning id`,
            [...values, zoneId],
          );
          if (!rows[0]) throw notFound("Unknown area.");
          id = rows[0].id;
        } else {
          const { rows } = await tx.query<{ id: string }>(
            `insert into delivery_zones (name, fee, min_order, free_over, days, active, sort_order)
             values ($1, $2, $3, $4, $5, $6, coalesce((select max(sort_order) + 1 from delivery_zones), 0))
             returning id`,
            values,
          );
          id = rows[0].id;
        }

        // Slots removed in the form: delete them, or hide them if past orders use them.
        if (zoneId) {
          const keep = z0.slots.flatMap((s) => (s.id ? [s.id] : []));
          const { rows: removed } = await tx.query<{ id: string }>(
            "select id from delivery_slots where zone_id = $1 and not (id = any($2::uuid[]))",
            [id, keep],
          );
          for (const slot of removed) {
            const used = await tx.query("select 1 from orders where slot_id = $1 limit 1", [
              slot.id,
            ]);
            if (used.rowCount) {
              await tx.query("update delivery_slots set active = false where id = $1", [slot.id]);
            } else {
              await tx.query("delete from delivery_slots where id = $1", [slot.id]);
            }
          }
        }

        for (const [sortOrder, s] of z0.slots.entries()) {
          const slotValues = [s.label, s.start, s.end, s.cutoffHours, s.active, sortOrder];
          if (s.id) {
            await tx.query(
              `update delivery_slots set label = $1, start_time = $2, end_time = $3, cutoff_hours = $4,
                 active = $5, sort_order = $6
               where id = $7 and zone_id = $8`,
              [...slotValues, s.id, id],
            );
          } else {
            await tx.query(
              `insert into delivery_slots (label, start_time, end_time, cutoff_hours, active, sort_order, zone_id)
               values ($1, $2, $3, $4, $5, $6, $7)`,
              [...slotValues, id],
            );
          }
        }
        return id;
      });
    } catch (error) {
      if (pgCode(error) === PG.UNIQUE_VIOLATION) {
        throw conflict("An area with this name already exists.", { name: "Already used" });
      }
      throw error;
    }
  }

  app.post("/delivery-zones", adminOnly, async (request, reply) => {
    const id = await saveZone(null, request.body);
    return reply.status(201).send({ id, message: "Delivery area saved." });
  });

  app.put<{ Params: { id: string } }>("/delivery-zones/:id", adminOnly, async (request) => {
    if (!uuid.safeParse(request.params.id).success) throw notFound("Unknown area.");
    const id = await saveZone(request.params.id, request.body);
    return { id, message: "Delivery area saved." };
  });

  app.delete<{ Params: { id: string } }>("/delivery-zones/:id", adminOnly, async (request) => {
    if (!uuid.safeParse(request.params.id).success) throw notFound("Unknown area.");
    try {
      const { rowCount } = await db.query("delete from delivery_zones where id = $1", [
        request.params.id,
      ]);
      if (!rowCount) throw notFound("Unknown area.");
    } catch (error) {
      if (pgCode(error) === PG.FK_VIOLATION) {
        throw conflict(
          "Past orders use this area, so it can't be deleted. Turn off “Deliver to this area” instead.",
        );
      }
      throw error;
    }
    return { message: "Delivery area deleted." };
  });

  // ---------------------------------------------------------------------------
  // Settings
  // ---------------------------------------------------------------------------
  app.get("/settings", async () => ({ settings: await settingsRows(db) }));

  app.put<{ Params: { key: string } }>("/settings/:key", adminOnly, async (request) => {
    const key = request.params.key as SettingsKey;
    if (!(key in settingsSchemas)) throw notFound("Unknown settings section.");
    const value = parseOr400(settingsSchemas[key] as z.ZodType, request.body);
    await transaction(db, async (tx) => {
      await tx.query("update settings set value = $1, updated_by = $2 where key = $3", [
        JSON.stringify(value),
        request.staff!.id,
        key,
      ]);
      if (key === "orders") {
        // The low-stock limit may have changed: re-run the availability rule on counted packs.
        await tx.query("update product_packs set track_stock = true where track_stock");
      }
    });
    return { message: `${LABELS[key]} saved.`, catalogueChanged: key === "orders" };
  });

  // ---------------------------------------------------------------------------
  // Policies
  // ---------------------------------------------------------------------------
  app.get("/policies", async () => {
    const { rows } = await db.query(
      "select slug, title, body, is_template, updated_at from policies order by slug",
    );
    return { policies: rows };
  });

  app.put<{ Params: { slug: string } }>("/policies/:slug", adminOnly, async (request) => {
    const slug = request.params.slug as PolicySlug;
    if (!POLICY_SLUGS.includes(slug)) throw notFound("Unknown policy.");
    const data = parseOr400(policySchema, request.body);
    if (/^TEMPLATE\b/m.test(data.body)) {
      throw badRequest("Remove the “TEMPLATE” line once you have reviewed the text.", {
        body: "Still marked as a template",
      });
    }
    await db.query(
      "update policies set title = $1, body = $2, is_template = false, updated_by = $3 where slug = $4",
      [data.title, data.body, request.staff!.id, slug],
    );
    return { message: "Policy saved." };
  });
}
