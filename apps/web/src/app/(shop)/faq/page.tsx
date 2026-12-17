import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { listDeliveryAreas } from "@/data/delivery";
import { loadSettings } from "@/data/settings";
import { whatsappLink } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Questions and answers",
  description: "How ordering, delivery, payment and freshness work at Benthota Fresh Fruits.",
  alternates: { canonical: "/faq" },
};

/** FAQ (plan v3 §12.8). Answers use the live settings, so they stay true. */
export default async function FaqPage() {
  const [settings, areas] = await Promise.all([loadSettings(), listDeliveryAreas()]);
  const pay = [
    settings.payment.cod && "cash on delivery",
    settings.payment.payAtPickup && "pay when you pick up",
    settings.payment.bankTransfer && "bank transfer",
  ].filter(Boolean);
  const wa = whatsappLink(
    settings.store.whatsapp,
    `Hello ${settings.store.name}! I have a question.`,
  );

  const groups: { title: string; items: { q: string; a: string }[] }[] = [
    {
      title: "Ordering",
      items: [
        {
          q: "How do I order?",
          a: "Choose your fruit in the Shop, add it to your cart and check out. You can also order on WhatsApp or visit our shop.",
        },
        {
          q: "Will you confirm my order?",
          a: "Yes. We confirm every order by WhatsApp or phone before we pack it. You also get an order number straight away.",
        },
        {
          q: "Why are prices for packs, not per kilo?",
          a: "Each pack (for example 1 kg or a box) has one fixed price, so what you see is what you pay. We also show the price per kg so you can compare.",
        },
      ],
    },
    {
      title: "Delivery",
      items: [
        {
          q: "Where do you deliver?",
          a: areas.length
            ? `We deliver to ${areas.map((a) => a.name).join(", ")}. You'll see the fee and any minimum order at checkout.`
            : "Delivery areas are shown at checkout. You can also pick up from our shop.",
        },
        {
          q: "When will my fruit arrive?",
          a: "You choose the delivery date and time slot at checkout. Slots close a few hours before they start.",
        },
        {
          q: "Can I pick up my order?",
          a: settings.orders.pickupEnabled
            ? "Yes. Choose “I'll pick it up” at checkout and pick a time during opening hours."
            : "Pickup isn't available right now.",
        },
      ],
    },
    {
      title: "Payment",
      items: [
        {
          q: "How can I pay?",
          a: pay.length ? `You can pay by ${pay.join(", ")}.` : "Please contact us about payment.",
        },
        {
          q: "How does bank transfer work?",
          a: "After you order, the confirmation page shows our bank details. Please send the payment slip to us on WhatsApp with your order number.",
        },
      ],
    },
    {
      title: "Freshness and returns",
      items: [
        {
          q: "What if fruit isn't fresh?",
          a: "Tell us within 24 hours with a photo and we'll make it right. See our Returns & freshness promise for details.",
        },
        {
          q: "How should I store fruit?",
          a: "Each product page has storage tips. Most fruit keeps best in the fridge.",
        },
      ],
    },
    {
      title: "Gift baskets",
      items: [
        {
          q: "Do you make fruit gift baskets?",
          a: "Yes. Tell us the occasion, budget and date on the Gift baskets page or on WhatsApp, and we'll make one for you.",
        },
      ],
    },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: groups.flatMap((g) =>
      g.items.map((i) => ({
        "@type": "Question",
        name: i.q,
        acceptedAnswer: { "@type": "Answer", text: i.a },
      })),
    ),
  };

  return (
    <main id="main" className="flex-1">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <PageHero title="Questions and answers">
        How ordering, delivery, payment and freshness work.
      </PageHero>
      <div className="mx-auto flex max-w-3xl flex-col gap-10 px-4 py-10">
        {groups.map((g) => (
          <section key={g.title} aria-labelledby={`faq-${g.title}`}>
            <h2 id={`faq-${g.title}`} className="mb-3 text-2xl">
              {g.title}
            </h2>
            <div className="divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface">
              {g.items.map((i) => (
                <details key={i.q} className="group px-4">
                  <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 font-ui font-semibold">
                    {i.q}
                    <span aria-hidden className="text-xl transition group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="pb-4 text-text-muted">
                    {i.a}{" "}
                    {i.q.startsWith("What if") && (
                      <Link href="/policies/returns" className="underline">
                        Read the promise
                      </Link>
                    )}
                  </p>
                </details>
              ))}
            </div>
          </section>
        ))}
        <section className="rounded-[var(--radius-md)] bg-surface-sage/40 p-6 text-center">
          <h2 className="text-2xl">Still need help?</h2>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {wa && (
              <Button asChild variant="whatsapp">
                <a href={wa} target="_blank" rel="noreferrer">
                  Ask on WhatsApp
                </a>
              </Button>
            )}
            <Button asChild variant="secondary">
              <Link href="/contact">Send a message</Link>
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
}
