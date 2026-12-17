import type { Availability, Channel } from "@/data/types";
import { cn } from "@/lib/cn";

const STYLES: Record<Availability | "store", { text: string; className: string }> = {
  "in-stock": { text: "In stock", className: "text-success" },
  low: { text: "Only a few left", className: "bg-warning/10 text-warning" },
  out: { text: "Sold out", className: "bg-text-muted/10 text-text-muted" },
  "coming-soon": { text: "Coming soon", className: "bg-primary/10 text-primary" },
  store: { text: "In store only", className: "bg-accent/15 text-text" },
};

/** Availability badge (plan v3 §12.1). Low counted stock shows the exact number. */
export function AvailabilityBadge({
  availability,
  channel,
  stockQty,
  className,
}: {
  availability: Availability;
  channel?: Channel;
  stockQty?: number;
  className?: string;
}) {
  const key = channel === "store" ? "store" : availability;
  const style = STYLES[key];
  const text = key === "low" && stockQty !== undefined ? `Only ${stockQty} left` : style.text;

  return (
    <span
      className={cn(
        "inline-block rounded-full px-2 py-0.5 text-xs font-medium",
        style.className,
        className,
      )}
    >
      {text}
    </span>
  );
}
