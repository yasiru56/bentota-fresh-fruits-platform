"use client";

import { LogOut, Menu, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Brand } from "@/components/brand";
import { Dialog, DialogTrigger, SheetContent } from "@/components/ui/dialog";
import type { StaffUser } from "@/data/auth";
import { cn } from "@/lib/cn";
import { logout } from "../auth-actions";
import { adminNav, isActive } from "../nav";

function NavLinks({ staff, onNavigate }: { staff: StaffUser; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="flex flex-col gap-1">
      {adminNav
        .filter((item) => item.roles.includes(staff.role))
        .map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 font-ui font-semibold",
                  active ? "bg-accent text-on-accent" : "text-on-dark/85 hover:bg-white/10",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
    </ul>
  );
}

function UserBox({ staff }: { staff: StaffUser }) {
  return (
    <div className="border-t border-white/15 pt-4 text-sm">
      <p className="font-semibold">{staff.name || staff.email}</p>
      <p className="text-on-dark/70">{staff.role === "admin" ? "Admin" : "Manager"}</p>
      <div className="mt-3 flex flex-col gap-1">
        <Link
          href="/admin/account"
          className="flex min-h-11 items-center gap-2 rounded-[var(--radius-sm)] px-3 hover:bg-white/10"
        >
          <UserRound className="size-4" aria-hidden /> My account
        </Link>
        <Link
          href="/"
          className="flex min-h-11 items-center gap-2 rounded-[var(--radius-sm)] px-3 hover:bg-white/10"
        >
          View site
        </Link>
        <form action={logout}>
          <button
            type="submit"
            className="flex min-h-11 w-full items-center gap-2 rounded-[var(--radius-sm)] px-3 text-left hover:bg-white/10"
          >
            <LogOut className="size-4" aria-hidden /> Log out
          </button>
        </form>
      </div>
    </div>
  );
}

/** Sidebar on desktop; a top bar with a menu sheet on phones and tablets. */
export function AdminSidebar({ staff }: { staff: StaffUser }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <aside className="band-dark sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 overflow-y-auto p-4 lg:flex">
        <Link href="/admin" aria-label="Admin dashboard">
          <Brand size="sm" subtitle="Admin" />
        </Link>
        <nav aria-label="Admin" className="flex-1">
          <NavLinks staff={staff} />
        </nav>
        <UserBox staff={staff} />
      </aside>

      <header className="band-dark sticky top-0 z-[var(--z-header)] flex h-14 items-center justify-between px-4 lg:hidden">
        <Link href="/admin" aria-label="Admin dashboard" className="min-w-0">
          <Brand size="sm" subtitle="Admin" />
        </Link>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger
            className="inline-flex size-11 items-center justify-center rounded-full hover:bg-white/10"
            aria-label="Open admin menu"
          >
            <Menu className="size-6" aria-hidden />
          </DialogTrigger>
          <SheetContent side="left" title="Admin menu" className="band-dark bg-dark text-on-dark">
            <nav aria-label="Admin" className="flex h-full flex-col justify-between gap-6">
              <NavLinks staff={staff} onNavigate={() => setOpen(false)} />
              <UserBox staff={staff} />
            </nav>
          </SheetContent>
        </Dialog>
      </header>
    </>
  );
}
