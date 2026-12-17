"use client";

import { Menu, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Dialog, DialogTrigger, SheetContent } from "@/components/ui/dialog";
import { isEnabled } from "@/config/features";
import { isActivePath, mainNav } from "@/config/navigation";
import { Brand } from "@/components/brand";
import { CartDrawer } from "@/features/cart/components/cart-drawer";
import { cn } from "@/lib/cn";

const navItems = mainNav.filter((item) => !item.feature || isEnabled(item.feature));

/**
 * Site header (plan v3 §12.5, §19.4): Forest Black band, current page
 * highlighted with lime and `aria-current`, a menu sheet on small screens.
 *
 * Reading the URL must happen inside <Suspense> (Cache Components rule), so
 * the page shell renders `HeaderShell` without a highlight and `Header`
 * streams in with it.
 */
export function Header({ shopName }: { shopName: string }) {
  return <HeaderShell shopName={shopName} pathname={usePathname()} />;
}

export function HeaderShell({ shopName, pathname }: { shopName: string; pathname: string | null }) {
  const [open, setOpen] = useState(false);

  const link = (item: (typeof navItems)[number], mobile = false) => {
    const active = pathname !== null && isActivePath(pathname, item.href);
    return (
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        onClick={mobile ? () => setOpen(false) : undefined}
        className={cn(
          "font-ui font-semibold",
          mobile
            ? cn(
                "flex min-h-12 items-center rounded-[var(--radius-sm)] px-3 text-lg",
                active ? "bg-accent text-on-accent" : "hover:bg-white/10",
              )
            : cn(
                "relative py-2 after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:rounded-full",
                active ? "text-accent after:bg-accent" : "text-on-dark/85 hover:text-on-dark",
              ),
        )}
      >
        {item.label}
      </Link>
    );
  };

  return (
    <header className="band-dark sticky top-0 z-[var(--z-header)] print:hidden">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-3 px-4">
        <Link href="/" aria-label={`${shopName}, home`} className="min-w-0">
          <Brand
            name={shopName}
            size="md"
            priority
            className="[&>span>span:first-child]:truncate"
          />
        </Link>

        <div className="flex items-center gap-1 lg:gap-6">
          <nav aria-label="Main" className="hidden items-center lg:flex">
            <ul className="flex items-center gap-6">
              {navItems.map((item) => (
                <li key={item.href}>{link(item)}</li>
              ))}
            </ul>
          </nav>

          {isEnabled("cart") && <CartDrawer />}

          {/* Staff login (Admin / Manager). Already logged in → goes straight to the dashboard. */}
          <Link
            href="/admin/login"
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-2 font-ui font-semibold text-on-dark/85 hover:bg-white/10 hover:text-on-dark lg:px-3"
            aria-label="Log in (staff)"
          >
            <UserRound className="size-6 lg:size-5" aria-hidden />
            <span className="hidden lg:inline">Log in</span>
          </Link>

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger
              className="inline-flex size-11 items-center justify-center rounded-full hover:bg-white/10 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="size-6" aria-hidden />
            </DialogTrigger>
            <SheetContent side="right" title="Menu" className="band-dark bg-dark text-on-dark">
              <nav aria-label="Main">
                <ul className="flex flex-col gap-1">
                  {navItems.map((item) => (
                    <li key={item.href}>{link(item, true)}</li>
                  ))}
                </ul>
              </nav>
            </SheetContent>
          </Dialog>
        </div>
      </div>
    </header>
  );
}
