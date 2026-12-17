import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Panel } from "@/components/ui/form";
import { requireStaff } from "@/data/auth";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";
import { getDashboard } from "@/features/admin/orders/queries";
import { colomboParts } from "@/lib/hours";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

async function Dashboard({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  const staff = await requireStaff();
  const { denied } = await searchParams;
  // Admins also get the list of what is still missing before launch.
  const { orders, catalogue: stats, setup } = await getDashboard();

  return (
    <>
      <AdminPageHeader
        title={`Hello${staff.name ? `, ${staff.name}` : ""}`}
        description="Here is what needs attention."
      />
      {denied && (
        <p
          role="alert"
          className="mb-4 rounded-[var(--radius-sm)] bg-warning/10 px-3 py-2 text-warning"
        >
          Only an Admin can open that page.
        </p>
      )}

      <div className="mb-4 grid gap-4 md:grid-cols-3">
        <Panel>
          <p className="text-sm text-text-muted">New orders to confirm</p>
          <p className="font-heading text-4xl font-bold" data-testid="new-orders">
            {orders.newOrders}
          </p>
          <Link href="/admin/orders?status=placed" className="text-sm underline">
            Open new orders
          </Link>
        </Panel>
        <Panel>
          <p className="text-sm text-text-muted">Deliveries and pickups today</p>
          <p className="font-heading text-4xl font-bold">{orders.todaysOpen}</p>
          <Link
            href={`/admin/orders?status=open&date=${colomboParts(new Date()).date}`}
            className="text-sm underline"
          >
            See today&apos;s orders
          </Link>
        </Panel>
        <Panel>
          <p className="text-sm text-text-muted">New messages</p>
          <p className="font-heading text-4xl font-bold">{orders.newMessages}</p>
          <Link href="/admin/messages" className="text-sm underline">
            Open messages
          </Link>
        </Panel>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Panel>
          <p className="text-sm text-text-muted">Products on the shop</p>
          <p className="font-heading text-4xl font-bold">{stats.liveCount}</p>
          <Link href="/admin/products" className="text-sm underline">
            Manage products
          </Link>
        </Panel>
        <Panel>
          <p className="text-sm text-text-muted">Hidden products</p>
          <p className="font-heading text-4xl font-bold">{stats.hiddenCount}</p>
          <Link href="/admin/products?status=hidden" className="text-sm underline">
            Show hidden
          </Link>
        </Panel>
        <Panel>
          <p className="text-sm text-text-muted">Packs low or sold out</p>
          <p className="font-heading text-4xl font-bold">{stats.attention.length}</p>
          <a href="#attention" className="text-sm underline">
            See the list
          </a>
        </Panel>
      </div>

      {setup.length > 0 && (
        <Panel title="Before launch" className="mt-6">
          <ul className="list-disc pl-5">
            {setup.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="Low or sold out" className="mt-6 scroll-mt-20">
        <span id="attention" />
        {stats.attention.length === 0 ? (
          <p className="text-text-muted">Everything is in stock.</p>
        ) : (
          <ul className="divide-y divide-border">
            {stats.attention.map((a) => (
              <li key={a.packId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Link href={`/admin/products/${a.productId}`} className="underline">
                  {a.productName} · {a.label}
                </Link>
                <span className={a.availability === "out" ? "text-text-muted" : "text-warning"}>
                  {a.availability === "out"
                    ? "Sold out"
                    : a.stockQty !== null
                      ? `${a.stockQty} left`
                      : "Low"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
