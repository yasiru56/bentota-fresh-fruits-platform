import type { Metadata } from "next";
import Link from "next/link";
import { CheckoutForm } from "@/features/checkout/components/checkout-form";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

/** Checkout (plan v3 §12.6). The cart lives in the browser, so the form renders there. */
export default function CheckoutPage() {
  return (
    <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
      <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
        <Link href="/shop" className="hover:underline">
          ← Continue shopping
        </Link>
      </nav>
      <h1 className="mt-2 mb-6 text-3xl md:text-5xl">Checkout</h1>
      <CheckoutForm />
    </main>
  );
}
