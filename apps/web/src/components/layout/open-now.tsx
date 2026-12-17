"use client";

import { useEffect, useState } from "react";
import type { HoursSettings } from "@/features/settings/schemas";
import { cn } from "@/lib/cn";
import { type OpenState, openState } from "@/lib/hours";

/**
 * Live "Open now / Closed" badge (plan v3 §12.8). Worked out in the browser
 * (Sri Lanka time) so pre-built pages never show a stale state.
 */
export function OpenNow({
  hours,
  tone = "dark",
  className,
}: {
  hours: HoursSettings;
  /** "dark" inside Forest Black bands, "light" on cream or white. */
  tone?: "dark" | "light";
  className?: string;
}) {
  const [state, setState] = useState<OpenState | null>(null);

  useEffect(() => {
    const update = () => setState(openState(hours, new Date()));
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [hours]);

  if (!state) return <span className={cn("inline-block h-6", className)} aria-hidden />;
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-2", className)}>
      <span
        className={cn(
          "rounded-full px-2 py-0.5 text-sm font-semibold",
          state.open
            ? tone === "dark"
              ? "bg-accent text-on-accent"
              : "bg-success text-white"
            : tone === "dark"
              ? "bg-white/15"
              : "bg-text-muted/15",
        )}
      >
        {state.open ? "Open now" : "Closed"}
      </span>
      <span className="text-sm opacity-85">{state.detail}</span>
    </span>
  );
}
