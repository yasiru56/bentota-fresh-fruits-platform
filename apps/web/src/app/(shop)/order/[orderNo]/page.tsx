import { CheckCircle2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { loadSettings } from "@/data/settings";
import { PAYMENT_LABELS } from "@/features/checkout/schema";
import { CopyButton, PrintButton } from "@/features/orders/components/order-actions";
import { getOrderForCustomer } from "@/features/orders/queries";
import { formatDate } from "@/lib/delivery-rules";
import { formatLKR } from "@/lib/money";
import { formatLkMobile } from "@/lib/phone";
import { whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Your order",
  robots: { index: false, follow: false },
};

/** Order confirmation (plan v3 §12.6). Opens only with the secret link. */
export default function OrderPage({ params, searchParams }: PageProps<"/order/[orderNo]">) {
  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
      <Suspense
        fallback={
          <div className="h-96 animate-pulse rounded-[var(--radius-md)] bg-border/50" aria-hidden />
        }
      >
        <Order params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Order({
  params,
  searchParams,
}: Pick<PageProps<"/order/[orderNo]">, "params" | "searchParams">) {
  const [{ orderNo }, sp] = await Promise.all([params, searchParams]);
  const token = typeof sp.t === "string" ? sp.t : "";
  const [order, settings] = await Promise.all([
    getOrderForCustomer(orderNo, token),
    loadSettings(),
  ]);
  if (!order) notFound();

  const delivery = order.fulfilment_method === "delivery";
  const when = delivery
    ? `${formatDate(order.fulfilment_date)}, ${order.slot_label}`
    : `${formatDate(order.fulfilment_date)} at ${order.pickup_time?.slice(0, 5)}`;
  const itemsText = order.items
    .map((i) => `${i.quantity} × ${i.name} (${i.pack_label})`)
    .join("\n");
  const wa = whatsappLink(
    settings.store.whatsapp,
    `Hello! I've placed order ${order.order_no}.\n${itemsText}\nTotal: ${formatLKR(order.total)}\n${
      delivery ? `Delivery: ${when}` : `Pickup: ${when}`
    }\nName: ${order.customer_name}`,
  );

  return (
    <article className="flex flex-col gap-6">
      <div className="rounded-[var(--radius-md)] bg-surface p-6 text-center">
        <CheckCircle2 className="mx-auto size-12 text-success" aria-hidden />
        <h1 className="mt-3 text-3xl md:text-4xl">Thank you! Your order is placed.</h1>
        <p className="mt-2 text-text-muted">
          We&apos;ll confirm it by WhatsApp or phone on {formatLkMobile(order.customer_phone)}.
        </p>
        <p className="mt-4 inline-flex flex-wrap items-center justify-center gap-2 rounded-full bg-surface-sage px-4 py-2 font-ui text-lg font-bold">
          Order number: <span data-testid="order-no">{order.order_no}</span>
          <CopyButton text={order.order_no} label="Order number" />
        </p>
      </div>

      <section
        className="rounded-[var(--radius-md)] border border-border bg-surface p-6"
        aria-labelledby="next-heading"
      >
        <h2 id="next-heading" className="text-xl">
          What happens next
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5">
          <li>We check your order and confirm it with you.</li>
          {order.payment_method === "bank-transfer" ? (
            <li>
              Pay <strong>{formatLKR(order.total)}</strong> by bank transfer and send the slip to us
              on WhatsApp, with your order number.
              {settings.payment.bankDetails && (
                <pre className="mt-2 rounded-[var(--radius-sm)] bg-bg p-3 font-sans whitespace-pre-wrap">
                  {settings.payment.bankDetails}
                </pre>
              )}
            </li>
          ) : (
            <li>
              Pay <strong>{formatLKR(order.total)}</strong>{" "}
              {order.payment_method === "cod"
                ? "in cash when your fruit arrives"
                : "when you pick up your order"}
              .
            </li>
          )}
          <li>{delivery ? `We deliver on ${when}.` : `Pick up your order on ${when}.`}</li>
        </ol>
        <div className="mt-5 flex flex-wrap gap-3 print:hidden">
          {wa && (
            <Button asChild variant="whatsapp">
              <a href={wa} target="_blank" rel="noreferrer">
                Send order to WhatsApp
              </a>
            </Button>
          )}
          <PrintButton />
          <Button asChild variant="ghost">
            <Link href="/shop">Continue shopping</Link>
          </Button>
        </div>
      </section>

      <section
        className="rounded-[var(--radius-md)] border border-border bg-surface p-6"
        aria-labelledby="summary-heading"
      >
        <h2 id="summary-heading" className="text-xl">
          Order summary
        </h2>
        <ul className="mt-3 divide-y divide-border">
          {order.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3 py-2">
              <span>
                {i.quantity} × {i.name} <span className="text-text-muted">({i.pack_label})</span>
              </span>
              <span className="font-medium whitespace-nowrap">{formatLKR(i.line_total)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 flex flex-col gap-1 border-t border-border pt-3">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatLKR(order.subtotal)}</dd>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-success">
              <dt>Discount</dt>
              <dd>− {formatLKR(order.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt>{delivery ? "Delivery" : "Pickup"}</dt>
            <dd>{order.delivery_fee === 0 ? "Free" : formatLKR(order.delivery_fee)}</dd>
          </div>
          <div className="flex justify-between border-t border-border pt-2 text-lg font-bold">
            <dt>Total</dt>
            <dd data-testid="order-total">{formatLKR(order.total)}</dd>
          </div>
        </dl>

        <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-ui font-bold">{delivery ? "Delivery" : "Pickup"}</dt>
            <dd className="mt-1">
              {when}
              {delivery && (
                <>
                  <br />
                  {order.zone_name}: {order.address}
                  {order.landmark && ` (${order.landmark})`}
                </>
              )}
            </dd>
          </div>
          <div>
            <dt className="font-ui font-bold">Payment</dt>
            <dd className="mt-1">{PAYMENT_LABELS[order.payment_method]}</dd>
          </div>
          {order.gift_recipient_name && (
            <div className="sm:col-span-2">
              <dt className="font-ui font-bold">Gift</dt>
              <dd className="mt-1">
                For {order.gift_recipient_name}
                {order.gift_message && <>: “{order.gift_message}”</>}
              </dd>
            </div>
          )}
        </dl>
      </section>

      <p className="text-sm text-text-muted print:hidden">
        Keep this page&apos;s link to see your order again. It is private to you.
      </p>
    </article>
  );
}
