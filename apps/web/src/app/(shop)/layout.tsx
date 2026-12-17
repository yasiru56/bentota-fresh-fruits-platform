import { Suspense } from "react";
import { Footer } from "@/components/layout/footer";
import { Header, HeaderShell } from "@/components/layout/header";
import { loadSettings } from "@/data/settings";

/**
 * Public pages share the header and footer (plan v3 §13.1). Settings are
 * cached and refreshed when an Admin saves them.
 */
export default async function ShopLayout({ children }: LayoutProps<"/">) {
  const settings = await loadSettings();
  return (
    <>
      <a
        href="#main"
        className="sr-only z-[var(--z-toast)] rounded bg-accent px-4 py-2 text-on-accent focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <Suspense fallback={<HeaderShell shopName={settings.store.name} pathname={null} />}>
        <Header shopName={settings.store.name} />
      </Suspense>
      <div className="flex flex-1 flex-col">{children}</div>
      <Footer settings={settings} />
    </>
  );
}
