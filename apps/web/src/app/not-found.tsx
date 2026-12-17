import { Suspense } from "react";
import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/layout/footer";
import { Header, HeaderShell } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { listCategories } from "@/data/products";
import { loadSettings } from "@/data/settings";

export const metadata: Metadata = { title: "Page not found" };

/**
 * Branded 404 for any unknown URL (plan v3 §12.5): normal header and
 * footer, a search box, ways back and popular fruit types.
 */
export default async function NotFound() {
  const [settings, categories] = await Promise.all([loadSettings(), listCategories()]);

  return (
    <>
      <Suspense fallback={<HeaderShell shopName={settings.store.name} pathname={null} />}>
        <Header shopName={settings.store.name} />
      </Suspense>
      <main
        id="main"
        className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center gap-5 px-4 py-16 text-center"
      >
        <p className="font-heading text-7xl font-bold text-text-muted" aria-hidden>
          404
        </p>
        <h1 className="text-3xl md:text-4xl">We couldn&apos;t find that page</h1>
        <p className="text-text-muted">
          The link may be old or mistyped. Try a search or pick a fruit type.
        </p>

        <form action="/shop" role="search" className="flex w-full max-w-md gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Search fruit</span>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-text-muted"
              aria-hidden
            />
            <input
              name="q"
              type="search"
              placeholder="Search fruit"
              className="h-11 w-full rounded-full border border-border-strong bg-surface pr-4 pl-10"
            />
          </label>
          <Button type="submit">Search</Button>
        </form>

        <div className="flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link href="/">Go to Home</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/shop">Browse fruit</Link>
          </Button>
        </div>

        {categories.length > 0 && (
          <ul className="flex flex-wrap justify-center gap-2" aria-label="Popular fruit types">
            {categories.slice(0, 6).map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/shop?cat=${c.slug}`}
                  className="inline-flex min-h-11 items-center rounded-full bg-surface-sage px-4 font-ui font-semibold hover:brightness-95"
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <Footer settings={settings} />
    </>
  );
}
