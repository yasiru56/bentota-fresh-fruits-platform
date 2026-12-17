import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { requireStaff } from "@/data/auth";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";
import { StatusBadge } from "@/features/admin/orders/components/status-badge";
import { ORDERS_PAGE_SIZE, STATUS_LABELS, listOrders } from "@/features/admin/orders/queries";
import { PAYMENT_LABELS } from "@/features/checkout/schema";
import { formatDate } from "@/lib/delivery-rules";
import { formatLKR } from "@/lib/money";
import { formatLkMobile } from "@/lib/phone";

export const metadata: Metadata = { title: "Orders" };

const placedFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Colombo",
});

export default function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  return (
    <>
      <AdminPageHeader
        title="Orders"
        description="New orders first. Open an order to confirm it, update it or mark it paid."
      />
      <Suspense fallback={<AdminSkeleton />}>
        <OrderList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function OrderList({ searchParams }: Pick<PageProps<"/admin/orders">, "searchParams">) {
  await requireStaff();
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const status = str("status") || "open";
  const q = str("q");
  const date = str("date");
  const page = Math.max(1, Number(str("page")) || 1);
  const { orders, total } = await listOrders({ status, q, date, page });
  const pages = Math.max(1, Math.ceil(total / ORDERS_PAGE_SIZE));
  const pageLink = (p: number) => {
    const params = new URLSearchParams({
      status,
      ...(q && { q }),
      ...(date && { date }),
      page: String(p),
    });
    return `/admin/orders?${params}`;
  };

  return (
    <>
      <form className="mb-4 flex flex-wrap items-end gap-3" role="search">
        <label className="flex flex-col text-sm">
          <span className="mb-1 font-medium">Search</span>
          <input
            name="q"
            defaultValue={q}
            placeholder="Order no., name or phone"
            className="h-11 w-56 rounded-[var(--radius-sm)] border border-border-strong bg-surface px-3"
          />
        </label>
        <label className="flex flex-col text-sm">
          <span className="mb-1 font-medium">Show</span>
          <select
            name="status"
            defaultValue={status}
            className="h-11 rounded-[var(--radius-sm)] border border-border-strong bg-surface px-2"
          >
            <option value="open">Open orders</option>
            <option value="all">All orders</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col text-sm">
          <span className="mb-1 font-medium">Delivery / pickup date</span>
          <input
            type="date"
            name="date"
            defaultValue={date}
            className="h-11 rounded-[var(--radius-sm)] border border-border-strong bg-surface px-2"
          />
        </label>
        <Button type="submit" variant="secondary">
          Apply
        </Button>
      </form>

      <p className="mb-2 text-sm text-text-muted" aria-live="polite">
        {total} {total === 1 ? "order" : "orders"}
      </p>

      {orders.length === 0 ? (
        <div className="rounded-[var(--radius-md)] border border-border bg-surface p-8 text-center text-text-muted">
          No orders match.
        </div>
      ) : (
        <ul className="flex flex-col gap-2" data-testid="order-list">
          {orders.map((o) => (
            <li key={o.id}>
              <Link
                href={`/admin/orders/${o.id}`}
                className="grid gap-2 rounded-[var(--radius-md)] border border-border bg-surface p-4 transition hover:border-border-strong sm:grid-cols-[1.2fr_1.5fr_1fr_auto] sm:items-center"
              >
                <span>
                  <span className="block font-ui font-bold">{o.order_no}</span>
                  <span className="text-sm text-text-muted">
                    {placedFmt.format(new Date(o.created_at))}
                  </span>
                </span>
                <span>
                  <span className="block font-medium">{o.customer_name}</span>
                  <span className="text-sm text-text-muted">
                    {formatLkMobile(o.customer_phone)} ·{" "}
                    {o.fulfilment_method === "delivery"
                      ? `${o.zone_name}, ${formatDate(o.fulfilment_date)} ${o.slot_label ?? ""}`
                      : `Pickup ${formatDate(o.fulfilment_date)} ${o.pickup_time?.slice(0, 5) ?? ""}`}
                  </span>
                </span>
                <span>
                  <span className="block font-semibold">{formatLKR(o.total)}</span>
                  <span className="text-sm text-text-muted">
                    {PAYMENT_LABELS[o.payment_method]} ·{" "}
                    {o.payment_status === "paid" ? "paid" : "not paid"}
                  </span>
                </span>
                <StatusBadge status={o.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center gap-3">
          {page > 1 && (
            <Link href={pageLink(page - 1)} className="underline">
              Previous
            </Link>
          )}
          <span className="text-sm">
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link href={pageLink(page + 1)} className="underline">
              Next
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
