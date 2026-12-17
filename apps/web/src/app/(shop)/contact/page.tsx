import type { Metadata } from "next";
import { ContactDetails } from "@/components/layout/contact-details";
import { PageHero } from "@/components/layout/page-hero";
import { loadSettings } from "@/data/settings";
import { ContactForm } from "@/features/contact/components/message-forms";

export const metadata: Metadata = {
  title: "Contact us",
  description:
    "Call, WhatsApp or send us a message about fruit, orders, gift baskets or bulk orders.",
  alternates: { canonical: "/contact" },
};

/** Contact page (plan v3 §12.8): a working form plus all contact details. */
export default async function ContactPage() {
  const settings = await loadSettings();
  return (
    <main id="main" className="flex-1">
      <PageHero title="Contact us">
        Questions about fruit, an order, a gift basket or a bulk order? Send us a message, call or
        WhatsApp.
      </PageHero>
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 lg:grid-cols-[1fr_360px]">
        <section
          aria-labelledby="form-heading"
          className="rounded-[var(--radius-md)] border border-border bg-surface p-5 md:p-8"
        >
          <h2 id="form-heading" className="mb-4 text-2xl">
            Send a message
          </h2>
          <ContactForm />
        </section>
        <aside
          aria-labelledby="details-heading"
          className="rounded-[var(--radius-md)] border border-border bg-surface p-5 md:p-8"
        >
          <h2 id="details-heading" className="mb-4 text-2xl">
            Talk to us
          </h2>
          <ContactDetails settings={settings} />
        </aside>
      </div>
    </main>
  );
}
