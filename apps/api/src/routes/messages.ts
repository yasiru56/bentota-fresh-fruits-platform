import type { FastifyInstance } from "fastify";
import {
  type BasketRequestInput,
  TOPICS,
  basketRequestSchema,
  contactSchema,
} from "../domain/contact-schema.ts";
import { normalizeLkMobile } from "../domain/phone.ts";
import { preHtml } from "../email.ts";
import { ApiError, parseOr400 } from "../errors.ts";
import { loadSettings } from "../services/catalogue.ts";

const MIN_FILL_MS = 3_000;
const MAX_PER_HOUR = 5;

/** Contact and gift-basket forms. Saved to Admin → Messages after spam checks. */
export async function messageRoutes(app: FastifyInstance) {
  const { db, mailer, config } = app.deps;
  const limit = { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } };

  async function spamCheck(startedAt: number, phone: string | null, email: string | null) {
    if (Date.now() - startedAt < MIN_FILL_MS) {
      throw new ApiError(
        429,
        "TOO_FAST",
        "Please take a moment to check your message, then send it again.",
      );
    }
    if (!phone && !email) return;
    const { rows } = await db.query<{ count: number }>(
      `select count(*) from messages
       where created_at >= now() - interval '1 hour'
         and (($1::text is not null and phone = $1) or ($2::text is not null and email = $2))`,
      [phone, email],
    );
    if (rows[0].count >= MAX_PER_HOUR) {
      throw new ApiError(
        429,
        "TOO_MANY",
        "You've sent several messages already. We'll reply soon.",
      );
    }
  }

  async function save(row: {
    topic: keyof typeof TOPICS;
    name: string;
    phone: string | null;
    email: string | null;
    body: string;
    basket_request?: Record<string, string>;
  }) {
    const { rows } = await db.query<{ ref_no: string }>(
      `insert into messages (ref_no, topic, name, phone, email, body, basket_request)
       values (next_message_ref(), $1, $2, $3, $4, $5, $6)
       returning ref_no`,
      [
        row.topic,
        row.name,
        row.phone,
        row.email,
        row.body.slice(0, 1000),
        row.basket_request ? JSON.stringify(row.basket_request) : null,
      ],
    );
    const refNo = rows[0].ref_no;

    // Let the shop know (not awaited: the customer gets their answer first).
    const settings = await loadSettings(db);
    const to = settings.orders.orderEmail || config.SHOP_ORDER_EMAIL;
    if (to) {
      const text = [
        `New message ${refNo} — ${TOPICS[row.topic]}`,
        `${row.name} · ${[row.phone, row.email].filter(Boolean).join(" · ")}`,
        "",
        row.body,
        ...(row.basket_request
          ? [
              "",
              ...Object.entries(row.basket_request)
                .filter(([, v]) => v)
                .map(([k, v]) => `${k}: ${v}`),
            ]
          : []),
      ].join("\n");
      void mailer.send({
        to,
        subject: `New message ${refNo}: ${TOPICS[row.topic]}`,
        text,
        html: preHtml(text),
        replyTo: row.email ?? undefined,
      });
    }
    return refNo;
  }

  app.post("/messages/contact", limit, async (request, reply) => {
    const v = parseOr400(contactSchema, request.body, "Please check the highlighted fields.");
    const phone = v.phone ? normalizeLkMobile(v.phone) : null;
    const email = v.email || null;
    await spamCheck(v.startedAt, phone, email);
    const refNo = await save({ topic: v.topic, name: v.name, phone, email, body: v.message });
    return reply.status(201).send({ refNo });
  });

  app.post("/messages/basket-request", limit, async (request, reply) => {
    const v = parseOr400(basketRequestSchema, request.body, "Please check the highlighted fields.");
    const phone = v.phone ? normalizeLkMobile(v.phone) : null;
    const email = v.email || null;
    await spamCheck(v.startedAt, phone, email);

    const details: Record<string, string> = {
      Occasion: v.occasion,
      Budget: v.budget,
      "Delivery date": v.date,
      Area: v.area,
      "For (recipient)": v.recipientName,
    } satisfies Record<string, BasketRequestInput["occasion"]>;
    const body = [
      v.message,
      "",
      ...Object.entries(details)
        .filter(([, val]) => val)
        .map(([k, val]) => `${k}: ${val}`),
    ].join("\n");
    const refNo = await save({
      topic: "gift-basket",
      name: v.name,
      phone,
      email,
      body,
      basket_request: details,
    });
    return reply.status(201).send({ refNo });
  });
}
