import type { ReactNode } from "react";
import { Brand } from "@/components/brand";

/** Centered card on a Forest Black page, used by login and password pages. */
export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main id="main" className="band-dark flex min-h-dvh flex-1 items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Brand size="lg" subtitle="Staff login" priority />
        </div>
        <div className="rounded-[var(--radius-md)] bg-surface p-6 text-text shadow-xl">
          <h1 className="mb-4 text-2xl">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}
