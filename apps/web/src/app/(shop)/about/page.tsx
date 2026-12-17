import { BadgeCheck, Scale, Truck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { loadSettings } from "@/data/settings";

export const metadata: Metadata = {
  title: "About us",
  description:
    "Benthota Fresh Fruits brings quality imported fruit to Aluthgama and the south and west coast.",
  alternates: { canonical: "/about" },
};

/**
 * About (plan v3 §12.8). Plain, factual wording; the owner can ask for
 * their own story to replace it.
 */
export default async function AboutPage() {
  const { store } = await loadSettings();
  return (
    <main id="main" className="flex-1">
      <PageHero title={`About ${store.name}`}>
        Quality imported fruit, chosen with care in Aluthgama and delivered across the south and
        west coast.
      </PageHero>

      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 md:grid-cols-2">
        <div className="flex flex-col gap-4 text-lg">
          <h2 className="text-3xl">Our shop</h2>
          <p>
            {store.name} is a fruit shop in Aluthgama. We bring in apples, pears, oranges,
            mandarins, grapes, berries, pomegranates and more, and check them before they reach you.
          </p>
          <p>
            You can visit us, order on WhatsApp, or order here on the website for delivery to
            Aluthgama, Galle, Panadura, Colombo, Malabe, Matara and nearby towns.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button asChild size="lg">
              <Link href="/shop">Shop fresh fruit</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/store">Visit our shop</Link>
            </Button>
          </div>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--radius-md)]">
          <Image
            src="/brand/hero.webp"
            alt="Apples, oranges and grapes on display at the shop"
            fill
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover"
          />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4" aria-labelledby="values-heading">
        <h2 id="values-heading" className="text-3xl">
          What we care about
        </h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            {
              icon: BadgeCheck,
              title: "Fresh fruit",
              text: "We check our fruit and only send what we would eat ourselves.",
            },
            {
              icon: Scale,
              title: "Clear prices",
              text: "Every pack has one clear price. What you see is what you pay.",
            },
            {
              icon: Truck,
              title: "Careful delivery",
              text: "Fruit is packed with care and delivered on the day and time you choose.",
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
    </main>
  );
}
