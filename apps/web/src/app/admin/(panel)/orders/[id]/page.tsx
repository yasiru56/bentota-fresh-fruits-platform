import { MessageCircle, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/form";
import { requireStaff } from "@/data/auth";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";
import { OrderControls } from "@/features/admin/orders/components/order-controls";
import { StatusBadge } from "@/features/admin/orders/components/status-badge";
import { STATUS_FLOW, STATUS_LABELS, getAdminOrder } from "@/features/admin/orders/queries";
import { PAYMENT_LABELS } from "@/features/checkout/schema";
import { PrintButton } from "@/features/orders/components/order-actions";
import { formatDate } from "@/lib/delivery-rules";
import { formatLKR } from "@/lib/money";
import { formatLkMobile } from "@/lib/phone";
import { telLink, whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Order" };

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Colombo",
});

export default function OrderDetailPage({ params }: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <OrderDetail params={params} />
    </Suspense>
  );
}

async function OrderDetail({ params }: Pick<PageProps<"/admin/orders/[id]">, "params">) {
  await requireStaff();
  const { id } = await params;
  const order = await getAdminOrder(id);
  if (!order) notFound();

  const delivery = order.fulfilment_method === "delivery";
  const when = delivery
    ? `${formatDate(order.fulfilment_date)}, ${order.slot_label}`
    : `${formatDate(order.fulfilment_date)} at ${order.pickup_time?.slice(0, 5)}`;
  const wa = whatsappLink(
    order.customer_phone.replace("+", ""),
    `Hello ${order.customer_name}, this is Benthota Fresh Fruits about your order ${order.order_no}.`,
  );

  return (
    <>
      <AdminPageHeader
        title={order.order_no}
        description={
          <>
            <StatusBadge status={order.status} /> · placed{" "}
            {timeFmt.format(new Date(order.created_at))} ·{" "}
            <Link href="/admin/orders" className="underline print:hidden">
              Back to orders
            </Link>
          </>
        }
        actions={
          <span className="flex flex-wrap gap-2 print:hidden">
            {wa && (
              <Button asChild variant="whatsapp" size="sm">
                <a href={wa} target="_blank" rel="noreferrer">
                  <MessageCircle className="size-4" aria-hidden /> WhatsApp
                </a>
              </Button>
            )}
            <Button asChild variant="secondary" size="sm">
              <a href={telLink(order.customer_phone)}>
                <Phone className="size-4" aria-hidden /> Call
              </a>
            </Button>
            <PrintButton />
          </span>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <Panel title="Items">
            <ul className="divide-y divide-border">
              {order.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-3 py-2">
                  <span>
                    <strong>{i.quantity} ×</strong> {i.name}{" "}
                    <span className="text-text-muted">({i.pack_label})</span>
                    <span className="block text-sm text-text-muted">
                      {formatLKR(i.unit_price)} each
                    </span>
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
                <div className="flex justify-between">
                  <dt>Discount {order.promo_code && `(${order.promo_code})`}</dt>
                  <dd>− {formatLKR(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>{delivery ? "Delivery" : "Pickup"}</dt>
                <dd>{order.delivery_fee === 0 ? "Free" : formatLKR(order.delivery_fee)}</dd>
              </div>
              <div className="flex justify-between text-lg font-bold">
                <dt>Total</dt>
                <dd>{formatLKR(order.total)}</dd>
              </div>
            </dl>
          </Panel>

          <Panel title="Customer and delivery">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="font-ui font-bold">Customer</dt>
                <dd>
                  {order.customer_name}
                  <br />
                  {formatLkMobile(order.customer_phone)}
                  {order.customer_email && (
                    <>
                      <br />
                      <a href={`mailto:${order.customer_email}`} className="underline">
                        {order.customer_email}
                      </a>
                    </>
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-ui font-bold">{delivery ? "Delivery" : "Pickup"}</dt>
                <dd>
                  {when}
                  {delivery && (
                    <>
                      <br />
                      {order.zone_name}
                      <br />
                      <span className="whitespace-pre-line">{order.address}</span>
                      {order.landmark && <> ({order.landmark})</>}
                    </>
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-ui font-bold">Payment</dt>
                <dd>
                  {PAYMENT_LABELS[order.payment_method]} ·{" "}
                  {order.payment_status === "paid" ? "Paid" : "Not paid yet"}
                </dd>
              </div>
              {order.gift_recipient_name && (
                <div>
                  <dt className="font-ui font-bold">Gift</dt>
                  <dd>
                    For {order.gift_recipient_name}
                    {order.gift_recipient_phone &&
                      ` · ${formatLkMobile(order.gift_recipient_phone)}`}
                    {order.gift_message && (
                      <>
                        <br />“{order.gift_message}”
                      </>
                    )}
                  </dd>
                </div>
              )}
              {order.notes && (
                <div className="sm:col-span-2">
                  <dt className="font-ui font-bold">Customer notes</dt>
                  <dd className="whitespace-pre-line">{order.notes}</dd>
                </div>
              )}
            </dl>
          </Panel>
        </div>

        <div className="flex flex-col gap-6">
          <OrderControls
            orderId={order.id}
            status={order.status}
            flow={STATUS_FLOW[order.fulfilment_method]}
            paid={order.payment_status === "paid"}
          />
          <Panel title="History">
            <ol className="flex flex-col gap-3">
              {order.history.map((h) => (
                <li key={h.id} className="border-l-2 border-border-strong pl-3">
                  <p className="font-medium">{STATUS_LABELS[h.status]}</p>
                  <p className="text-sm text-text-muted">{timeFmt.format(new Date(h.at))}</p>
                  {h.note && <p className="text-sm">{h.note}</p>}
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}
