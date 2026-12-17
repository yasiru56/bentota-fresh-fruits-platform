import type { FastifyInstance } from "fastify";
import { notFound } from "../errors.ts";
import { getOrderForCustomer, placeOrder } from "../services/orders.ts";

/** Checkout and the customer's order page. */
export async function orderRoutes(app: FastifyInstance) {
  const { db, config, mailer } = app.deps;

  app.post(
    "/orders",
    // A real person places a few orders an hour at most; this stops scripts.
    { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const order = await placeOrder(
        { db, mailer, shopOrderEmail: config.SHOP_ORDER_EMAIL, siteUrl: config.SITE_URL },
        request.body,
      );
      request.log.info({ orderNo: order.orderNo }, "order placed");
      return reply.status(201).send(order);
    },
  );

  app.get<{ Params: { orderNo: string }; Querystring: { token?: string } }>(
    "/orders/:orderNo",
    async (request) => {
      const order = await getOrderForCustomer(
        db,
        request.params.orderNo,
        request.query.token ?? "",
      );
      if (!order) throw notFound("Order not found.");
      return { order };
    },
  );
}
