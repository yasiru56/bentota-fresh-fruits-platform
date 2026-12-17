"use client";

import { Plus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { useCart } from "../store";

/** Shared "add" behaviour: add, then a toast with "View cart" (plan v3 §15.2). */
export function useAddToCart() {
  const add = useCart((s) => s.add);
  const setOpen = useCart((s) => s.setOpen);
  return (
    item: { productId: string; packId: string; name: string; packLabel: string },
    quantity: number,
    max: number,
  ) => {
    add({ productId: item.productId, packId: item.packId, quantity }, max);
    toast.success(`Added ${quantity > 1 ? `${quantity} × ` : ""}${item.name} (${item.packLabel})`, {
      action: { label: "View cart", onClick: () => setOpen(true) },
    });
  };
}

/** The round "+" on a product card, for products with a single pack. */
export function QuickAddButton({
  productId,
  packId,
  name,
  packLabel,
  max,
  className,
}: {
  productId: string;
  packId: string;
  name: string;
  packLabel: string;
  max: number;
  className?: string;
}) {
  const addToCart = useAddToCart();
  return (
    <button
      type="button"
      onClick={() => addToCart({ productId, packId, name, packLabel }, 1, max)}
      className={cn(
        "relative z-10 inline-flex size-11 items-center justify-center rounded-full bg-primary text-on-primary transition hover:brightness-125",
        className,
      )}
      aria-label={`Add ${name} (${packLabel}) to cart`}
    >
      <Plus className="size-5" aria-hidden />
    </button>
  );
}
