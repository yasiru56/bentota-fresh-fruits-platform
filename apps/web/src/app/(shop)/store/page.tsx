import { BadgeCheck, MessageCircle, ShoppingBasket } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ContactDetails } from "@/components/layout/contact-details";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { loadSettings } from "@/data/settings";

export const metadata: Metadata = {
  title: "Visit our shop",
  description:
    "Find Benthota Fresh Fruits in Aluthgama: address, map, opening hours and directions.",
  alternates: { canonical: "/store" },
};

/** Store page (plan v3 §12.8): map, address, hours with Open now, why visit. */
export default async function StorePage() {
  const settings = await loadSettings();
  const { store } = settings;
  const mapQuery = encodeURIComponent(
    store.address.replace(/\n/g, ", ") || `${store.name}, Aluthgama`,
  );

  return (
    <main id="main" className="flex-1">
      <PageHero title="Visit our shop">
        Come and choose your fruit in person. We&apos;re happy to help you pick the best of the day.
      </PageHero>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 lg:grid-cols-[360px_1fr]">
        <section
          aria-labelledby="find-heading"
          className="rounded-[var(--radius-md)] border border-border bg-surface p-5 md:p-6"
        >
          <h2 id="find-heading" className="mb-4 text-2xl">
            Find us
          </h2>
          <ContactDetails
            settings={settings}
            whatsappText={`Hello ${store.name}! Do you have this in stock today?`}
          />
        </section>
        <div className="min-h-80 overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface">
          <iframe
            title={`Map showing ${store.name}`}
            src={`https://www.google.com/maps?q=${mapQuery}&output=embed`}
            className="h-full min-h-80 w-full"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-4" aria-labelledby="why-visit">
        <h2 id="why-visit" className="text-3xl">
          Why visit
        </h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            {
              icon: BadgeCheck,
              title: "Pick your own",
              text: "See and choose every fruit yourself before you buy.",
            },
            {
              icon: ShoppingBasket,
              title: "More in store",
              text: "Some fruit is only sold at the shop, and new stock often arrives first here.",
            },
            {
              icon: MessageCircle,
              title: "Ask before you come",
              text: "Message us on WhatsApp to check what's in stock today.",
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
        <div className="mt-8">
          <Button asChild size="lg">
            <Link href="/shop">Or order online</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
