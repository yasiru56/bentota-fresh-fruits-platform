import type { Db } from "../db.ts";
import { checkoutSchema, PAYMENT_LABELS } from "../domain/checkout-schema.ts";
import { deliveryOptions, formatDate, pickupOptions } from "../domain/delivery-rules.ts";
import { formatLKR } from "../domain/money.ts";
import { formatLkMobile, normalizeLkMobile } from "../domain/phone.ts";
import { orderTotals, priceCart } from "../domain/pricing.ts";
import type { Settings } from "../domain/settings-schemas.ts";
import { type Mailer, preHtml } from "../email.ts";
import { ApiError, fieldErrorsFrom } from "../errors.ts";
import {
  type DeliveryArea,
  listDeliveryAreas,
  listVisibleProducts,
  loadSettings,
} from "./catalogue.ts";

/** A rule of the shop stopped the order (area, time slot, payment, minimum order). */
const rule = (message: string, fieldErrors?: Record<string, string>) =>
  new ApiError(422, "RULE", message, { fieldErrors });
/** Prices or the cart changed since the customer looked. */
const priceChanged = (message: string) => new ApiError(409, "PRICE_CHANGED", message);

export interface PlacedOrder {
  orderNo: string;
  token: string;
  /** True when counted stock went down, so the shop should refresh availability. */
  stockChanged: boolean;
}

/**
 * Places an order. Never trusts the browser: prices, delivery fee, dates,
 * slots and payment options are all checked again here with live data, then
 * `create_order` saves everything in one transaction.
 */
export async function placeOrder(
  deps: { db: Db; mailer: Mailer; shopOrderEmail: string; siteUrl: string },
  input: unknown,
  now = new Date(),
): Promise<PlacedOrder> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    throw new ApiError(400, "VALIDATION", "Please check the highlighted fields.", {
      fieldErrors: fieldErrorsFrom(parsed.error),
    });
  }
  const v = parsed.data;
  const { db } = deps;

  const [products, areas, settings] = await Promise.all([
    listVisibleProducts(db),
    listDeliveryAreas(db),
    loadSettings(db),
  ]);

  // 1. Prices from the catalogue, never from the browser.
  const cart = priceCart(v.lines, products, settings.orders.maxQtyPerLine);
  if (cart.lines.length === 0)
    throw priceChanged("The items in your cart are no longer available.");
  if (cart.issues.length > 0) {
    throw priceChanged("Some items in your cart changed. Please check your cart and try again.");
  }

  // 2. Delivery or pickup rules (Sri Lanka time).
  const closed = settings.hours.closedDates.map((c) => c.date);
  let fulfilment:
    | { method: "delivery"; zone: DeliveryArea; slot: DeliveryArea["slots"][number] }
    | { method: "pickup" };

  if (v.method === "delivery") {
    const zone = areas.find((a) => a.id === v.zoneId);
    if (!zone) throw rule("We don't deliver to that area.", { zoneId: "Choose another area" });
    const day = deliveryOptions(zone, closed, settings.orders.bookingDaysAhead, now).find(
      (d) => d.date === v.date,
    );
    const slot = day?.slots.find((s) => s.id === v.slotId);
    if (!slot) {
      throw rule("That delivery time is no longer available. Please choose another.", {
        slotId: "Choose another time",
      });
    }
    if (v.payment === "bank-transfer" ? !settings.payment.bankTransfer : !settings.payment.cod) {
      throw rule("That payment option isn't available.", { payment: "Choose another option" });
    }
    fulfilment = { method: "delivery", zone, slot };
  } else {
    if (!settings.orders.pickupEnabled) throw rule("Pickup isn't available right now.");
    const day = pickupOptions(
      settings.hours,
      settings.orders.bookingDaysAhead,
      settings.orders.pickupLeadMinutes,
      now,
    ).find((d) => d.date === v.date);
    if (!day?.times.includes(v.pickupTime)) {
      throw rule("That pickup time is no longer available. Please choose another.", {
        pickupTime: "Choose another time",
      });
    }
    if (
      v.payment === "bank-transfer" ? !settings.payment.bankTransfer : !settings.payment.payAtPickup
    ) {
      throw rule("That payment option isn't available.", { payment: "Choose another option" });
    }
    fulfilment = { method: "pickup" };
  }

  // 3. Totals and minimum order.
  const totals = orderTotals(
    cart.subtotal,
    fulfilment.method === "delivery"
      ? { method: "delivery", zone: fulfilment.zone }
      : { method: "pickup" },
  );
  if (totals.belowMinimum > 0) {
    throw rule(
      `The minimum order for this area is ${formatLKR(totals.subtotal + totals.belowMinimum)}. Add ${formatLKR(totals.belowMinimum)} more.`,
    );
  }
  if (totals.total !== v.expectedTotal) {
    throw priceChanged(
      `Prices changed while you were checking out. The new total is ${formatLKR(totals.total)}. Please check and place your order again.`,
    );
  }

  // 4. Save in one transaction.
  const payload = {
    idempotency_key: v.idempotencyKey,
    prefix: "BFF",
    customer_name: v.name,
    customer_phone: v.phone,
    customer_email: v.email,
    fulfilment_method: v.method,
    fulfilment_date: v.date,
    zone_id: fulfilment.method === "delivery" ? fulfilment.zone.id : "",
    zone_name: fulfilment.method === "delivery" ? fulfilment.zone.name : "",
    address: fulfilment.method === "delivery" ? v.address : "",
    landmark: fulfilment.method === "delivery" ? v.landmark : "",
    slot_id: fulfilment.method === "delivery" ? fulfilment.slot.id : "",
    slot_label: fulfilment.method === "delivery" ? fulfilment.slot.label : "",
    pickup_time: fulfilment.method === "pickup" ? v.pickupTime : "",
    gift_recipient_name: v.gift ? v.recipientName : "",
    gift_recipient_phone:
      v.gift && v.recipientPhone ? (normalizeLkMobile(v.recipientPhone) ?? "") : "",
    gift_message: v.gift ? v.giftMessage : "",
    subtotal: totals.subtotal,
    discount: totals.discount,
    delivery_fee: totals.deliveryFee,
    total: totals.total,
    payment_method: v.payment,
    notes: v.notes,
    items: cart.lines.map((l) => ({
      product_id: l.productId,
      pack_id: l.packId,
      name: l.name,
      pack_label: l.packLabel,
      unit_price: l.unitPrice,
      quantity: l.quantity,
      line_total: l.lineTotal,
    })),
  };

  let saved: { order_no: string; access_token: string; created: boolean };
  try {
    const { rows } = await db.query<{ order_no: string; access_token: string; created: boolean }>(
      "select * from create_order($1::jsonb)",
      [JSON.stringify(payload)],
    );
    saved = rows[0];
  } catch (error) {
    const outOfStock = /OUT_OF_STOCK:([0-9a-f-]{36})/.exec((error as Error).message);
    if (outOfStock) {
      const line = cart.lines.find((l) => l.packId === outOfStock[1]);
      throw new ApiError(
        409,
        "CONFLICT",
        `Sorry, ${line ? `${line.name} (${line.packLabel})` : "an item"} just sold out. Please check your cart.`,
        { details: { stockChanged: true } },
      );
    }
    throw error;
  }

  const stockChanged = cart.lines.some(
    (l) =>
      products.find((p) => p.id === l.productId)?.packs.find((pk) => pk.id === l.packId)
        ?.trackStock,
  );

  // 5. Tell the shop. Not awaited: the customer gets their answer first.
  const to = settings.orders.orderEmail || deps.shopOrderEmail;
  if (to && saved.created) {
    void sendNewOrderEmail(deps, to, saved.order_no, v, cart.lines, totals, fulfilment, settings);
  }

  return { orderNo: saved.order_no, token: saved.access_token, stockChanged };
}

async function sendNewOrderEmail(
  deps: { mailer: Mailer; siteUrl: string },
  to: string,
  orderNo: string,
  v: ReturnType<typeof checkoutSchema.parse>,
  lines: ReturnType<typeof priceCart>["lines"],
  totals: ReturnType<typeof orderTotals>,
  fulfilment:
    { method: "delivery"; zone: { name: string }; slot: { label: string } } | { method: "pickup" },
  _settings: Settings,
) {
  const when =
    fulfilment.method === "delivery"
      ? `Delivery to ${fulfilment.zone.name}, ${formatDate(v.date)}, ${fulfilment.slot.label}`
      : `Pickup ${formatDate(v.date)} at ${v.pickupTime}`;
  const rows = lines.map(
    (l) => `${l.quantity} × ${l.name} (${l.packLabel}) — ${formatLKR(l.lineTotal)}`,
  );
  const adminUrl = `${deps.siteUrl.replace(/\/$/, "")}/admin/orders`;
  const text = [
    `New order ${orderNo}`,
    "",
    `${v.name} · ${formatLkMobile(v.phone)}${v.email ? ` · ${v.email}` : ""}`,
    when,
    fulfilment.method === "delivery"
      ? `Address: ${v.address}${v.landmark ? ` (${v.landmark})` : ""}`
      : "",
    v.gift ? `Gift for ${v.recipientName}${v.giftMessage ? `: "${v.giftMessage}"` : ""}` : "",
    "",
    ...rows,
    "",
    `Subtotal ${formatLKR(totals.subtotal)} · Delivery ${formatLKR(totals.deliveryFee)} · Total ${formatLKR(totals.total)}`,
    `Payment: ${PAYMENT_LABELS[v.payment]}`,
    v.notes ? `Notes: ${v.notes}` : "",
    "",
    `Open in admin: ${adminUrl}`,
  ]
    .filter((line, i, all) => line !== "" || all[i - 1] !== "")
    .join("\n");
  await deps.mailer.send({
    to,
    subject: `New order ${orderNo} — ${formatLKR(totals.total)}`,
    text,
    html: preHtml(text),
    replyTo: v.email || undefined,
  });
}

/** An order for its confirmation page, only when the secret token matches. */
export async function getOrderForCustomer(db: Db, orderNo: string, token: string) {
  if (!/^[A-Z]{2,5}-\d{6}-\d{4}$/.test(orderNo) || !/^[0-9a-f]{64}$/.test(token)) return null;
  const { rows } = await db.query(
    `${ORDER_WITH_ITEMS_SQL} where o.order_no = $1 and o.access_token = $2`,
    [orderNo, token],
  );
  return rows[0] ?? null;
}

/** An order row with its items and status history, as one JSON object. */
export const ORDER_WITH_ITEMS_SQL = `
  select o.*,
    coalesce((select json_agg(i order by i.name) from order_items i where i.order_id = o.id), '[]') as items,
    coalesce((select json_agg(h order by h.at) from order_status_history h where h.order_id = o.id), '[]') as history
  from orders o`;
