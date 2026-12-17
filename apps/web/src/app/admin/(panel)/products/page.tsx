import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { requireStaff } from "@/data/auth";
import { AdminPageHeader, AdminSkeleton } from "@/features/admin/components/page-header";
import { PackAvailability } from "@/features/admin/products/components/pack-availability";
import {
  type ProductStatusFilter,
  listAdminProducts,
  listCategories,
} from "@/features/admin/products/queries";
import { storageUrl } from "@/lib/images";
import { formatLKR } from "@/lib/money";

export const metadata: Metadata = { title: "Products" };

const STATUSES: { value: ProductStatusFilter; label: string }[] = [
  { value: "live", label: "On the shop" },
  { value: "hidden", label: "Hidden" },
  { value: "archived", label: "Archived" },
  { value: "all", label: "All" },
];

export default function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  return (
    <>
      <AdminPageHeader
        title="Products"
        description="Add fruit, set packs and prices, upload photos and switch availability."
        actions={
          <Button asChild>
            <Link href="/admin/products/new">
              <Plus className="size-4" aria-hidden /> New product
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<AdminSkeleton />}>
        <ProductList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ProductList({ searchParams }: Pick<PageProps<"/admin/products">, "searchParams">) {
  await requireStaff();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const cat = typeof sp.cat === "string" ? sp.cat : "";
  const status = (STATUSES.find((s) => s.value === sp.status)?.value ??
    "live") as ProductStatusFilter;

  const [products, categories] = await Promise.all([
    listAdminProducts({ q, categoryId: cat || undefined, status }),
    listCategories(),
  ]);

  return (
    <>
      <form className="mb-4 flex flex-wrap items-end gap-3" role="search">
        <label className="flex flex-col text-sm">
          <span className="mb-1 font-medium">Search</span>
          <input
            name="q"
            defaultValue={q}
            placeholder="Name or web address"
            className="h-11 w-56 rounded-[var(--radius-sm)] border border-border-strong bg-surface px-3"
          />
        </label>
        <label className="flex flex-col text-sm">
          <span className="mb-1 font-medium">Fruit type</span>
          <select
            name="cat"
            defaultValue={cat}
            className="h-11 rounded-[var(--radius-sm)] border border-border-strong bg-surface px-2"
          >
            <option value="">All</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col text-sm">
          <span className="mb-1 font-medium">Show</span>
          <select
            name="status"
            defaultValue={status}
            className="h-11 rounded-[var(--radius-sm)] border border-border-strong bg-surface px-2"
          >
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="secondary">
          Apply
        </Button>
      </form>

      <p className="mb-2 text-sm text-text-muted" aria-live="polite">
        {products.length} {products.length === 1 ? "product" : "products"}
      </p>

      {products.length === 0 ? (
        <div className="rounded-[var(--radius-md)] border border-border bg-surface p-8 text-center">
          <p className="mb-4">No products match.</p>
          <Button asChild>
            <Link href="/admin/products/new">Add a product</Link>
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {products.map((p) => (
            <li
              key={p.id}
              className="grid gap-3 rounded-[var(--radius-md)] border border-border bg-surface p-3 sm:grid-cols-[72px_1fr] md:grid-cols-[72px_1fr_1.4fr]"
            >
              <div className="size-[72px] overflow-hidden rounded-[var(--radius-sm)] bg-bg">
                {p.images[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail
                  <img
                    src={storageUrl(p.images[0].path)}
                    alt=""
                    className="size-full object-cover"
                  />
                ) : (
                  <span className="flex size-full items-center justify-center text-xs text-text-muted">
                    No photo
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <Link
                  href={`/admin/products/${p.id}`}
                  className="font-ui text-lg font-semibold underline-offset-2 hover:underline"
                >
                  {p.name}
                </Link>
                <p className="text-sm text-text-muted">
                  {p.categoryName} · {p.origin === "local" ? "Local" : "Imported"}
                  {p.channel === "store" && " · In store only"}
                </p>
                <p className="mt-1 flex flex-wrap gap-1 text-xs">
                  {p.archivedAt ? (
                    <span className="rounded-full bg-text-muted/15 px-2 py-0.5">Archived</span>
                  ) : !p.active ? (
                    <span className="rounded-full bg-warning/15 px-2 py-0.5 text-warning">
                      Hidden
                    </span>
                  ) : (
                    <span className="rounded-full bg-success/10 px-2 py-0.5 text-success">
                      On the shop
                    </span>
                  )}
                  {p.featured && (
                    <span className="rounded-full bg-surface-sage px-2 py-0.5">Featured</span>
                  )}
                  {p.isSample && (
                    <span className="rounded-full bg-sale px-2 py-0.5 text-on-sale">Sample</span>
                  )}
                  {p.images.length === 0 && (
                    <span className="rounded-full bg-danger/10 px-2 py-0.5 text-danger">
                      Needs a photo
                    </span>
                  )}
                </p>
              </div>
              <ul className="flex flex-col gap-2 sm:col-span-2 md:col-span-1">
                {p.packs.map((pack) => (
                  <li key={pack.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm">
                      <span className="font-medium">{pack.label}</span>{" "}
                      {pack.price !== null && (
                        <span className="text-text-muted">· {formatLKR(pack.price)}</span>
                      )}
                      {!pack.active && <span className="text-text-muted"> · hidden</span>}
                    </span>
                    <PackAvailability pack={pack} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
