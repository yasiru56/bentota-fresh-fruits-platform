import type { Metadata } from "next";
import Image from "next/image";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { listDeliveryAreas } from "@/data/delivery";
import { loadSettings } from "@/data/settings";
import { BasketRequestForm } from "@/features/contact/components/message-forms";
import { whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Fruit gift baskets",
  description:
    "Fruit gift baskets made to order for birthdays, visits, thank-yous and corporate gifts.",
  alternates: { canonical: "/baskets" },
};

/**
 * Gift basket request page (plan v3 §12.7, F-45): a real, working page.
 * Requests go to Admin → Messages. Ready-made baskets come in Phase 2.
 */
export default async function BasketsPage() {
  const [settings, areas] = await Promise.all([loadSettings(), listDeliveryAreas()]);
  const wa = whatsappLink(
    settings.store.whatsapp,
    `Hello ${settings.store.name}! I'd like a fruit gift basket. Occasion: … Budget: … Date: …`,
  );

  return (
    <main id="main" className="flex-1">
      <PageHero title="Fruit gift baskets">
        A basket of fresh imported fruit makes a lovely gift. Tell us what you need and we&apos;ll
        make it for you.
      </PageHero>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 lg:grid-cols-[1fr_420px]">
        <section
          aria-labelledby="request-heading"
          className="rounded-[var(--radius-md)] border border-border bg-surface p-5 md:p-8"
        >
          <h2 id="request-heading" className="text-2xl">
            Ask for a gift basket
          </h2>
          <p className="mt-1 mb-6 text-text-muted">
            We&apos;ll reply with ideas and a price, usually the same day.
          </p>
          <BasketRequestForm areas={areas.map((a) => a.name)} />
        </section>

        <aside className="flex flex-col gap-6">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--radius-md)]">
            <Image
              src="/brand/hero.webp"
              alt="Fresh apples, oranges and grapes"
              fill
              sizes="(min-width: 1024px) 420px, 100vw"
              className="object-cover"
            />
          </div>
          <section
            aria-labelledby="how-heading"
            className="rounded-[var(--radius-md)] border border-border bg-surface p-5"
          >
            <h2 id="how-heading" className="text-2xl">
              How it works
            </h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Tell us the occasion, budget, date and any favourite fruits.</li>
              <li>We reply with ideas and a price.</li>
              <li>We pack your basket with care and deliver it, or you pick it up.</li>
            </ol>
            {wa && (
              <Button asChild variant="whatsapp" className="mt-4">
                <a href={wa} target="_blank" rel="noreferrer">
                  Ask on WhatsApp instead
                </a>
              </Button>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
