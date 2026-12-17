import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { colomboParts } from "../../domain/hours.ts";
import { ApiError, badRequest, notFound } from "../../errors.ts";
import { ORDER_WITH_ITEMS_SQL } from "../../services/orders.ts";

const STATUSES = [
  "placed",
  "confirmed",
  "packed",
  "out-for-delivery",
  "ready-for-pickup",
  "delivered",
  "picked-up",
  "cancelled",
] as const;
const statusSchema = z.enum(STATUSES);
const uuid = z.uuid();
export const ORDERS_PAGE_SIZE = 30;

/** Orders, messages and dashboard numbers. Admins and Managers. */
export async function adminOrderRoutes(app: FastifyInstance) {
  const { db } = app.deps;

  // ---------------------------------------------------------------------------
  // Dashboard
  // ---------------------------------------------------------------------------
  app.get("/dashboard", async (request) => {
    const today = colomboParts(new Date()).date;
    const [counts, attention] = await Promise.all([
      db.query<{
        new_orders: number;
        todays_open: number;
        new_messages: number;
        live_products: number;
        hidden_products: number;
        live_without_photo: number;
      }>(
        `select
           (select count(*) from orders where status = 'placed') as new_orders,
           (select count(*) from orders where fulfilment_date = $1
              and status not in ('delivered', 'picked-up', 'cancelled')) as todays_open,
           (select count(*) from messages where status = 'new') as new_messages,
           (select count(*) from products where active and archived_at is null) as live_products,
           (select count(*) from products where not active and archived_at is null) as hidden_products,
           (select count(*) from products p where p.active and p.archived_at is null
              and not exists (select 1 from product_images i where i.product_id = p.id)) as live_without_photo`,
        [today],
      ),
      db.query<{
        pack_id: string;
        label: string;
        availability: "low" | "out";
        stock_qty: number | null;
        product_id: string;
        product_name: string;
      }>(
        `select pk.id as pack_id, pk.label, pk.availability, pk.stock_qty,
                p.id as product_id, p.name as product_name
         from product_packs pk join products p on p.id = pk.product_id
         where pk.availability in ('low', 'out') and pk.active and p.active and p.archived_at is null
         order by pk.availability, p.name`,
      ),
    ]);
    const c = counts.rows[0];

    // Admins also see what is still missing before launch.
    let setup: string[] = [];
    if (request.staff!.role === "admin") {
      const [settings, policies] = await Promise.all([
        db.query<{ value: Record<string, unknown> }>(
          "select value from settings where key = 'store'",
        ),
        db.query<{ title: string; is_template: boolean }>(
          "select title, is_template from policies order by slug",
        ),
      ]);
      const store = settings.rows[0]?.value;
      if (
        !store?.whatsapp ||
        !store?.email ||
        !store?.address ||
        !(store?.phones as unknown[])?.length
      ) {
        setup.push("Add the shop's phone, WhatsApp, email and address in Settings.");
      }
      for (const p of policies.rows)
        if (p.is_template) setup.push(`Review the “${p.title}” policy.`);
      if (c.live_without_photo)
        setup.push(`${c.live_without_photo} product(s) on the shop have no photo.`);
      setup = setup.slice(0, 8);
    }

    return {
      orders: { newOrders: c.new_orders, todaysOpen: c.todays_open, newMessages: c.new_messages },
      catalogue: {
        liveCount: c.live_products,
        hiddenCount: c.hidden_products,
        attention: attention.rows.map((p) => ({
          packId: p.pack_id,
          label: p.label,
          availability: p.availability,
          stockQty: p.stock_qty,
          productId: p.product_id,
          productName: p.product_name,
        })),
      },
      setup,
    };
  });

  // ---------------------------------------------------------------------------
  // Orders
  // ---------------------------------------------------------------------------
  app.get<{ Querystring: { status?: string; q?: string; date?: string; page?: string } }>(
    "/orders",
    async (request) => {
      const { status, q, date } = request.query;
      const page = Math.max(1, Number.parseInt(request.query.page ?? "1", 10) || 1);
      const where: string[] = [];
      const params: unknown[] = [];
      const add = (sql: string, value: unknown) => {
        params.push(value);
        where.push(sql.replace("?", `$${params.length}`));
      };

      if (status === "open") where.push("status not in ('delivered', 'picked-up', 'cancelled')");
      else if (status && (STATUSES as readonly string[]).includes(status))
        add("status = ?", status);
      if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) add("fulfilment_date = ?", date);
      if (q) {
        const text = q.replace(/[%_\\]/g, " ").trim();
        const digits = text.replace(/\D/g, "");
        if (text) {
          params.push(`%${text}%`);
          const n = params.length;
          const parts = [`order_no ilike $${n}`, `customer_name ilike $${n}`];
          if (digits.length >= 4) {
            params.push(`%${digits.replace(/^0/, "")}%`);
            parts.push(`customer_phone like $${params.length}`);
          }
          where.push(`(${parts.join(" or ")})`);
        }
      }
      const whereSql = where.length ? `where ${where.join(" and ")}` : "";
      params.push(ORDERS_PAGE_SIZE, (page - 1) * ORDERS_PAGE_SIZE);
      const { rows } = await db.query<Record<string, unknown> & { full_count: number }>(
        `select id, order_no, status, customer_name, customer_phone, fulfilment_method,
                fulfilment_date, slot_label, pickup_time, zone_name, total, payment_method,
                payment_status, created_at, count(*) over () as full_count
         from orders ${whereSql}
         order by created_at desc
         limit $${params.length - 1} offset $${params.length}`,
        params,
      );
      const total = rows[0]?.full_count ?? 0;
      return {
        orders: rows.map(({ full_count: _, ...o }) => o),
        total,
        pageSize: ORDERS_PAGE_SIZE,
      };
    },
  );

  app.get<{ Params: { id: string } }>("/orders/:id", async (request) => {
    if (!uuid.safeParse(request.params.id).success) throw notFound("Order not found.");
    const { rows } = await db.query(`${ORDER_WITH_ITEMS_SQL} where o.id = $1`, [request.params.id]);
    if (!rows[0]) throw notFound("Order not found.");
    return { order: rows[0] };
  });

  app.post<{ Params: { id: string } }>("/orders/:id/status", async (request) => {
    const body = z
      .object({ status: statusSchema, note: z.string().max(1000).default("") })
      .safeParse(request.body);
    if (!uuid.safeParse(request.params.id).success || !body.success)
      throw badRequest("Invalid change.");
    try {
      await db.query("select update_order_status($1, $2, $3, $4)", [
        request.params.id,
        body.data.status,
        request.staff!.id,
        body.data.note.trim().slice(0, 300),
      ]);
    } catch (error) {
      const message = (error as Error).message;
      if (/ORDER_CANCELLED/.test(message)) {
        throw new ApiError(
          409,
          "ORDER_CANCELLED",
          "This order is cancelled. Ask the customer to place a new order.",
        );
      }
      if (/NOT_FOUND/.test(message)) throw notFound("Order not found.");
      throw error;
    }
    request.log.info(
      { orderId: request.params.id, status: body.data.status },
      "order status changed",
    );
    return {
      message:
        body.data.status === "cancelled"
          ? "Order cancelled. Counted stock was put back."
          : "Status updated.",
      stockChanged: body.data.status === "cancelled",
    };
  });

  app.post<{ Params: { id: string } }>("/orders/:id/payment", async (request) => {
    const body = z.object({ paid: z.boolean() }).safeParse(request.body);
    if (!uuid.safeParse(request.params.id).success || !body.success)
      throw badRequest("Unknown order.");
    const { rowCount } = await db.query("update orders set payment_status = $1 where id = $2", [
      body.data.paid ? "paid" : "pending",
      request.params.id,
    ]);
    if (!rowCount) throw notFound("Order not found.");
    return { message: body.data.paid ? "Marked as paid." : "Marked as not paid." };
  });

  // ---------------------------------------------------------------------------
  // Messages
  // ---------------------------------------------------------------------------
  app.get<{ Querystring: { status?: string } }>("/messages", async (request) => {
    const status = ["new", "read", "archived"].includes(request.query.status ?? "")
      ? request.query.status
      : "new";
    const { rows } = await db.query(
      `select id, ref_no, topic, name, phone, email, body, status, created_at
       from messages where status = $1 order by created_at desc limit 100`,
      [status],
    );
    return { messages: rows };
  });

  app.post<{ Params: { id: string } }>("/messages/:id/status", async (request) => {
    const body = z.object({ status: z.enum(["new", "read", "archived"]) }).safeParse(request.body);
    if (!uuid.safeParse(request.params.id).success || !body.success)
      throw badRequest("Invalid change.");
    const { rowCount } = await db.query("update messages set status = $1 where id = $2", [
      body.data.status,
      request.params.id,
    ]);
    if (!rowCount) throw notFound("Message not found.");
    const s = body.data.status;
    return {
      message:
        s === "archived"
          ? "Message archived."
          : s === "read"
            ? "Marked as read."
            : "Marked as new.",
    };
  });
}
