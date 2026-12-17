"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { Availability } from "@/data/types";
import { cn } from "@/lib/cn";
import { setPackAvailability, setPackStock } from "../actions";

const LABELS: Record<Availability, string> = {
  "in-stock": "In stock",
  low: "Low",
  out: "Sold out",
  "coming-soon": "Coming soon",
};

/**
 * One-tap availability for a pack (plan v3 §12.9): a status menu, or a stock
 * count when the pack counts stock. Saves at once and shows a toast.
 */
export function PackAvailability({
  pack,
}: {
  pack: {
    id: string;
    label: string;
    price: number | null;
    trackStock: boolean;
    stockQty: number | null;
    availability: Availability;
  };
}) {
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState(pack.availability);
  const [qty, setQty] = useState(String(pack.stockQty ?? 0));

  if (pack.price === null) {
    return <span className="text-sm text-text-muted">Coming soon (no price)</span>;
  }

  if (pack.trackStock) {
    const save = () => {
      const n = Number(qty);
      if (!Number.isInteger(n) || n < 0) {
        toast.error("Enter a whole number, 0 or more.");
        return;
      }
      if (n === pack.stockQty) return;
      startTransition(async () => {
        const res = await setPackStock(pack.id, n);
        if (res.ok) toast.success(`${pack.label}: ${n} in stock`);
        else toast.error(res.error);
      });
    };
    return (
      <label className="inline-flex items-center gap-2 text-sm">
        <span className="sr-only">Stock for {pack.label}</span>
        <input
          type="number"
          min={0}
          inputMode="numeric"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), save())}
          disabled={pending}
          className="h-10 w-20 rounded-[var(--radius-sm)] border border-border-strong bg-surface px-2"
        />
        <span className="text-text-muted">in stock</span>
      </label>
    );
  }

  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <span className="sr-only">Availability for {pack.label}</span>
      <select
        value={value}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value as "in-stock" | "low" | "out";
          const prev = value;
          setValue(next);
          startTransition(async () => {
            const res = await setPackAvailability(pack.id, next);
            if (res.ok) toast.success(`${pack.label}: ${LABELS[next]}`);
            else {
              setValue(prev);
              toast.error(res.error);
            }
          });
        }}
        className={cn(
          "h-10 rounded-[var(--radius-sm)] border border-border-strong bg-surface px-2 font-medium",
          value === "out" && "text-text-muted",
          value === "low" && "text-warning",
          value === "in-stock" && "text-success",
        )}
      >
        <option value="in-stock">In stock</option>
        <option value="low">Low</option>
        <option value="out">Sold out</option>
      </select>
    </label>
  );
}
