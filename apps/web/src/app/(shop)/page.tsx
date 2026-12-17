import { ArrowRight, BadgeCheck, MapPin, Scale, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { OpenNow } from "@/components/layout/open-now";
import { Button } from "@/components/ui/button";
import { listDeliveryAreas } from "@/data/delivery";
import { listCategories, listProducts } from "@/data/products";
import { loadSettings } from "@/data/settings";
import { ProductCard } from "@/features/catalogue/components/product-card";
import { DAY_NAMES } from "@/features/settings/schemas";
import { hoursSummary } from "@/lib/hours";
import { formatLKR } from "@/lib/money";
import { sortProducts } from "@/lib/shop-filters";
import { telLink, whatsappLink } from "@/lib/whatsapp";

/**
 * Home (plan v3 §14). Pre-built from cached data; refreshed when staff save
 * products, delivery areas or settings. Sections whose pages don't exist yet
 * (offers, baskets, about, FAQ) are added when those pages are built.
 */
export default async function Home() {
  const settings = await loadSettings();
  const { store, hours } = settings;
  const [products, categories, areas] = await Promise.all([
    listProducts(),
    listCategories(),
    listDeliveryAreas(),
  ]);

  const featured = sortProducts(products, "featured").slice(0, 8);
  const wa = whatsappLink(store.whatsapp, `Hello ${store.name}! I'd like to order some fruit.`);

  return (
    <main id="main" className="flex-1">
      <section className="band-dark relative isolate overflow-hidden">
        {/* Owner's market photo, darkened so the name stays easy to read. */}
        <Image
          src="/brand/hero.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="-z-20 object-cover"
        />
        <div
          className="absolute inset-0 -z-10 bg-gradient-to-r from-dark via-dark/85 to-dark/40"
          aria-hidden
        />
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 md:grid-cols-[1fr_auto] md:py-24">
          <div className="flex flex-col gap-6">
            <h1 className="text-5xl leading-[1.05] sm:text-6xl md:text-7xl lg:text-8xl">
              {store.name}
            </h1>
            <p className="max-w-2xl font-heading text-2xl font-semibold text-accent md:text-3xl">
              Fresh imported fruit, packed with care and delivered to your door.
            </p>
            {store.tagline && <p className="max-w-2xl text-lg text-on-dark/85">{store.tagline}</p>}
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" variant="accent">
                <Link href="/shop">
                  Shop fresh fruit <ArrowRight className="size-5" aria-hidden />
                </Link>
              </Button>
              {wa && (
                <Button
                  asChild
                  size="lg"
                  variant="ghost"
                  className="border border-on-dark/40 text-on-dark hover:bg-white/10"
                >
                  <a href={wa} target="_blank" rel="noreferrer">
                    Order on WhatsApp
                  </a>
                </Button>
              )}
            </div>
          </div>
          <Image
            src="/brand/logo.jpg"
            alt={`${store.name} logo`}
            width={220}
            height={220}
            priority
            className="hidden rounded-full shadow-2xl ring-4 ring-accent/50 md:block"
          />
        </div>
      </section>

      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-12" aria-labelledby="types-heading">
          <h2 id="types-heading" className="text-3xl">
            Shop by fruit type
          </h2>
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/shop?cat=${c.slug}`}
                  className="flex min-h-20 items-center justify-between gap-2 rounded-[var(--radius-md)] border border-border bg-surface px-4 py-3 font-ui font-semibold transition hover:border-border-strong hover:bg-surface-sage/40"
                >
                  <span>{c.name}</span>
                  <span className="rounded-full bg-surface-sage px-2 py-0.5 text-sm">
                    {c.count}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14" aria-labelledby="fresh-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="fresh-heading" className="text-3xl">
              Fresh this week
            </h2>
            <Link
              href="/shop"
              className="inline-flex min-h-11 items-center gap-1 font-ui font-bold underline-offset-4 hover:underline"
            >
              See all fruit <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {featured.map((p, i) => (
              <li key={p.id} className="flex">
                <ProductCard product={p} priority={i < 4} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-4 pt-14" aria-labelledby="gift-heading">
        <div className="band-dark relative isolate overflow-hidden rounded-[var(--radius-md)] p-8 md:p-12">
          <div
            aria-hidden
            className="absolute inset-0 -z-10"
            style={{
              backgroundImage:
                "radial-gradient(circle at 90% 10%, rgb(196 242 90 / .25), transparent 45%), radial-gradient(circle at 0% 100%, rgb(214 168 75 / .25), transparent 40%)",
            }}
          />
          <h2 id="gift-heading" className="text-3xl md:text-4xl">
            Fruit gift baskets, made to order
          </h2>
          <p className="mt-2 max-w-2xl text-lg text-on-dark/85">
            For birthdays, visits, thank-yous and corporate gifts. Tell us the occasion and budget,
            and we&apos;ll make it for you.
          </p>
          <Button asChild size="lg" variant="accent" className="mt-6">
            <Link href="/baskets">Ask for a gift basket</Link>
          </Button>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-14" aria-labelledby="why-heading">
        <h2 id="why-heading" className="text-3xl">
          Why shop with us
        </h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            {
              icon: BadgeCheck,
              title: "Picked for freshness",
              text: "We choose every fruit by hand and only send what we would eat ourselves.",
            },
            {
              icon: Scale,
              title: "Fixed pack prices",
              text: "Every pack has one clear price, with the price per kg shown. What you see is what you pay.",
            },
            {
              icon: Truck,
              title: "Imported, delivered",
              text: "Quality imported apples, oranges, grapes and more, delivered from Aluthgama to your door.",
            },
          ].map(({ icon: Icon, title, text }) => (
            <li
              key={title}
              className="rounded-[var(--radius-md)] border border-border bg-surface p-5"
            >
              <Icon className="size-7 text-success" aria-hidden />
              <h3 className="mt-3 text-xl">{title}</h3>
              <p className="mt-1 text-text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      {areas.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14" aria-labelledby="delivery-heading">
          <h2 id="delivery-heading" className="text-3xl">
            Where we deliver
          </h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {areas.map((a) => (
              <li
                key={a.id}
                className="rounded-[var(--radius-md)] border border-border bg-surface p-4"
              >
                <h3 className="font-ui text-lg font-semibold">{a.name}</h3>
                <p className="mt-1 text-sm">
                  Delivery {formatLKR(a.fee)}
                  {a.minOrder > 0 && ` · minimum order ${formatLKR(a.minOrder)}`}
                </p>
                {a.freeOver && (
                  <p className="text-sm text-success">Free delivery from {formatLKR(a.freeOver)}</p>
                )}
                <p className="mt-1 text-sm text-text-muted">
                  {a.days.length === 7
                    ? "Every day"
                    : a.days.map((d) => DAY_NAMES[d].slice(0, 3)).join(", ")}
                  {a.slots.length > 0 && ` · ${a.slots.map((s) => s.label).join(", ")}`}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-4 pt-14" aria-labelledby="visit-heading">
        <div className="grid gap-6 rounded-[var(--radius-md)] border border-border bg-surface p-6 md:grid-cols-2">
          <div>
            <h2 id="visit-heading" className="text-3xl">
              Visit our shop
            </h2>
            <OpenNow hours={hours} tone="light" className="mt-3" />
            {store.address && (
              <p className="mt-4 flex gap-2">
                <MapPin className="mt-1 size-4 shrink-0" aria-hidden />
                <span className="whitespace-pre-line">{store.address}</span>
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-3">
              {store.mapUrl && (
                <Button asChild variant="secondary">
                  <a href={store.mapUrl} target="_blank" rel="noreferrer">
                    Get directions
                  </a>
                </Button>
              )}
              {store.phones[0] && (
                <Button asChild variant="secondary">
                  <a href={telLink(store.phones[0])}>Call {store.phones[0]}</a>
                </Button>
              )}
            </div>
          </div>
          <table className="self-start text-left">
            <caption className="mb-2 text-left font-ui font-semibold">Opening hours</caption>
            <tbody>
              {hoursSummary(hours).map((row) => (
                <tr key={row.days} className="border-t border-border">
                  <th scope="row" className="py-2 pr-6 font-medium">
                    {row.days}
                  </th>
                  <td className="py-2">{row.hours}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="mx-auto max-w-7xl px-4 pt-10 text-center text-lg">
        Have a question about delivery, payment or freshness?{" "}
        <Link href="/faq" className="font-semibold underline">
          See questions and answers
        </Link>
      </p>
    </main>
  );
}
