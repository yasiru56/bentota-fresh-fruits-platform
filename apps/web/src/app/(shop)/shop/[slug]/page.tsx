import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listDeliveryAreas } from "@/data/delivery";
import { getProductBySlug, listProducts } from "@/data/products";
import { loadSettings } from "@/data/settings";
import type { Product } from "@/data/types";
import { ProductCard } from "@/features/catalogue/components/product-card";
import { BuyPanel } from "@/features/product/components/buy-panel";
import { ProductGallery } from "@/features/product/components/product-gallery";
import { env } from "@/lib/env";
import { storageUrl } from "@/lib/images";
import { formatLKR } from "@/lib/money";
import { isBuyable } from "@/lib/packs";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Every product page is pre-built; new ones are built on first visit (plan v3 §13.2). */
export async function generateStaticParams() {
  const products = await listProducts();
  // Cache Components needs at least one entry; an unknown slug renders "not found".
  return products.length ? products.map((p) => ({ slug: p.slug })) : [{ slug: "none" }];
}

export async function generateMetadata({ params }: PageProps<"/shop/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Fruit not found", robots: { index: false } };
  const photo = product.images[0];
  const description =
    product.description || `${product.name} from ${product.category.name}. Fixed pack prices.`;
  return {
    title: product.name,
    description,
    alternates: { canonical: `/shop/${product.slug}` },
    openGraph: {
      title: product.name,
      description,
      type: "website",
      images: photo ? [{ url: storageUrl(photo.path), alt: photo.alt }] : undefined,
    },
  };
}

/**
 * `params` is read at the top, outside any <Suspense>, so each product gets
 * its own cached page (the rule when Partial Prefetching is off).
 */
export default async function ProductPage({ params }: PageProps<"/shop/[slug]">) {
  const { slug } = await params;
  return (
    <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:py-8">
      <ProductDetail slug={slug} />
    </main>
  );
}

async function ProductDetail({ slug }: { slug: string }) {
  const [product, settings, all, areas] = await Promise.all([
    getProductBySlug(slug),
    loadSettings(),
    listProducts(),
    listDeliveryAreas(),
  ]);
  if (!product) notFound();

  const related = all
    .filter((p) => p.id !== product.id && p.category.id === product.category.id)
    .sort((a, b) => Number(b.packs.some(isBuyable)) - Number(a.packs.some(isBuyable)))
    .slice(0, 4);
  const lowestFee = areas.length ? Math.min(...areas.map((a) => a.fee)) : null;

  return (
    <>
      <ProductJsonLd product={product} />
      <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
        <ol className="flex flex-wrap gap-2">
          <li>
            <Link href="/" className="hover:underline">
              Home
            </Link>
          </li>
          <li aria-hidden>›</li>
          <li>
            <Link href="/shop" className="hover:underline">
              Shop
            </Link>
          </li>
          <li aria-hidden>›</li>
          <li>
            <Link href={`/shop?cat=${product.category.slug}`} className="hover:underline">
              {product.category.name}
            </Link>
          </li>
          <li aria-hidden>›</li>
          <li aria-current="page" className="text-text">
            {product.name}
          </li>
        </ol>
      </nav>

      <div className="mt-4 grid gap-8 lg:grid-cols-2 lg:gap-12">
        <ProductGallery images={product.images} name={product.name} />

        <div>
          <p className="flex flex-wrap gap-2 text-sm">
            <span className="rounded-full bg-surface-sage px-2 py-0.5 font-medium">
              {product.origin === "local" ? "Local" : "Imported"}
            </span>
            <span className="rounded-full border border-border px-2 py-0.5">
              {product.category.name}
            </span>
          </p>
          <h1 className="mt-3 text-4xl md:text-5xl">{product.name}</h1>
          {product.description && (
            <p className="mt-3 text-lg text-text-muted">{product.description}</p>
          )}

          <div className="mt-6">
            <BuyPanel
              product={product}
              whatsapp={settings.store.whatsapp}
              maxPerLine={settings.orders.maxQtyPerLine}
              mapUrl={settings.store.mapUrl}
            />
          </div>

          {lowestFee !== null && product.channel !== "store" && (
            <p className="mt-6 rounded-[var(--radius-sm)] bg-surface px-4 py-3 text-sm">
              Delivery from {formatLKR(lowestFee)} to {areas.length}{" "}
              {areas.length === 1 ? "area" : "areas"}.{" "}
              <Link href="/policies/delivery" className="underline">
                Delivery information
              </Link>
            </p>
          )}

          <div className="mt-6 divide-y divide-border border-y border-border">
            {product.originStory && (
              <details className="group py-3">
                <summary className="flex min-h-11 cursor-pointer items-center font-ui font-bold">
                  Where it comes from
                </summary>
                <p className="mt-2 whitespace-pre-line">{product.originStory}</p>
              </details>
            )}
            {product.storageTips && (
              <details className="py-3" open>
                <summary className="flex min-h-11 cursor-pointer items-center font-ui font-bold">
                  Storage tips
                </summary>
                <p className="mt-2 whitespace-pre-line">{product.storageTips}</p>
              </details>
            )}
            {product.nutrition.length > 0 && (
              <details className="py-3">
                <summary className="flex min-h-11 cursor-pointer items-center font-ui font-bold">
                  Nutrition highlights
                </summary>
                <ul className="mt-2 list-disc pl-6">
                  {product.nutrition.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </details>
            )}
            {product.seasonMonths.length > 0 && (
              <details className="py-3">
                <summary className="flex min-h-11 cursor-pointer items-center font-ui font-bold">
                  Season
                </summary>
                <p className="mt-2">
                  Best in {product.seasonMonths.map((m) => MONTHS[m - 1]).join(", ")}.
                </p>
              </details>
            )}
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16" aria-labelledby="related-heading">
          <h2 id="related-heading" className="text-3xl">
            More {product.category.name.toLowerCase()}
          </h2>
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {related.map((p) => (
              <li key={p.id} className="flex">
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Product and breadcrumb structured data for Google (plan v3 §12.10). */
function ProductJsonLd({ product }: { product: Product }) {
  const base = env.siteUrl.replace(/\/$/, "");
  const url = `${base}/shop/${product.slug}`;
  const offers = product.packs
    .filter((p) => p.price !== null)
    .map((p) => ({
      "@type": "Offer",
      name: p.label,
      price: p.price,
      priceCurrency: "LKR",
      url,
      availability:
        product.channel === "store"
          ? "https://schema.org/InStoreOnly"
          : isBuyable(p)
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
    }));
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      description: product.description || undefined,
      image: product.images.map((i) => storageUrl(i.path)),
      category: product.category.name,
      offers: offers.length ? offers : undefined,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${base}/` },
        { "@type": "ListItem", position: 2, name: "Shop", item: `${base}/shop` },
        { "@type": "ListItem", position: 3, name: product.name, item: url },
      ],
    },
  ];
  return (
    <script
      type="application/ld+json"
      // JSON.stringify output with "<" escaped cannot break out of the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
