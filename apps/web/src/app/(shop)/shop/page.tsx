import type { Metadata } from "next";
import Link from "next/link";
import { listCategories, listProducts } from "@/data/products";
import { loadSettings } from "@/data/settings";
import { ShopBrowser } from "@/features/catalogue/components/shop-browser";
import { whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Shop fresh fruit",
  description:
    "Local and imported fruit in fixed packs, with clear prices per kg. Filter by fruit type, origin and offers.",
  alternates: { canonical: "/shop" },
};

/**
 * Shop (plan v3 §12.4): all visible products are pre-built into the page;
 * search, filters and sort run in the browser from the URL.
 */
export default async function ShopPage() {
  const [products, categories, settings] = await Promise.all([
    listProducts(),
    listCategories(),
    loadSettings(),
  ]);
  const wa = whatsappLink(settings.store.whatsapp, "Hello! I'm looking for some fruit:");

  return (
    <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
      <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
        <ol className="flex gap-2">
          <li>
            <Link href="/" className="hover:underline">
              Home
            </Link>
          </li>
          <li aria-hidden>›</li>
          <li aria-current="page">Shop</li>
        </ol>
      </nav>
      <h1 className="mt-2 text-3xl md:text-5xl">Shop fresh fruit</h1>
      <p className="mt-2 text-text-muted">
        Every price is for a fixed pack, so what you see is what you pay.
      </p>

      {products.length === 0 ? (
        <p
          role="status"
          className="mt-8 rounded-[var(--radius-md)] border border-border bg-surface p-6"
        >
          No fruit is listed right now. Please check back soon.
        </p>
      ) : (
        <ShopBrowser products={products} categories={categories} whatsappHref={wa} />
      )}
    </main>
  );
}
