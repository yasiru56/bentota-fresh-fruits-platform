"use client";

import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { type ComponentProps, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger, SheetContent } from "@/components/ui/dialog";
import { storageUrl } from "@/lib/images";
import { formatLKR } from "@/lib/money";
import { type CartIssue, type CartLine, freeDeliveryGap, priceCart } from "@/lib/pricing";
import { useHydrated } from "@/lib/use-hydrated";
import { useCatalogue } from "../catalogue";
import { cartCount, useCart } from "../store";

function issueText(i: CartIssue): string {
  if (i.kind === "removed") return `${i.name} is no longer sold and was removed.`;
  if (i.kind === "unavailable")
    return `${i.name} (${i.packLabel}) is not available right now and was removed.`;
  return `Only ${i.quantity} of ${i.name} (${i.packLabel}) can be ordered, so we changed the quantity.`;
}

/** Header cart button with a count badge (plan v3 §15.1). Opens the drawer. */
function CartButton(props: ComponentProps<"button">) {
  const hydrated = useHydrated();
  const lines = useCart((s) => s.lines);
  const count = hydrated ? cartCount(lines) : 0;

  return (
    <button
      type="button"
      {...props}
      className="relative inline-flex size-11 items-center justify-center rounded-full hover:bg-white/10"
      aria-label={count ? `Cart, ${count} ${count === 1 ? "item" : "items"}` : "Cart, empty"}
      data-testid="cart-button"
    >
      <ShoppingBag className="size-6" aria-hidden />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-accent px-1 text-center text-xs font-bold text-on-accent">
          {count}
        </span>
      )}
    </button>
  );
}

/**
 * Cart button + drawer (plan v3 §12.6): checks every line against the live catalogue
 * when it opens, explains any changes, shows the free-delivery progress and
 * leads to checkout. Removing a line offers Undo.
 */
export function CartDrawer() {
  const open = useCart((s) => s.open);
  const setOpen = useCart((s) => s.setOpen);
  const lines = useCart((s) => s.lines);
  const setQuantity = useCart((s) => s.setQuantity);
  const remove = useCart((s) => s.remove);
  const restore = useCart((s) => s.restore);
  const replace = useCart((s) => s.replace);
  const { catalogue, error, retry } = useCatalogue(open);

  const priced = useMemo(
    () =>
      catalogue
        ? priceCart(lines, catalogue.products, catalogue.settings.orders.maxQtyPerLine)
        : null,
    [catalogue, lines],
  );

  // Apply catalogue changes to the saved cart once, and tell the customer why.
  const reported = useRef("");
  useEffect(() => {
    if (!priced || priced.issues.length === 0) return;
    const key = JSON.stringify(priced.issues);
    if (reported.current === key) return;
    reported.current = key;
    for (const issue of priced.issues) toast.warning(issueText(issue));
    replace(
      priced.lines.map(({ productId, packId, quantity }) => ({ productId, packId, quantity })),
    );
  }, [priced, replace]);

  const gap = priced && catalogue ? freeDeliveryGap(priced.subtotal, catalogue.areas) : null;

  // Undo lives inside the drawer: a toast behind an open dialog can't be reached.
  const [undo, setUndo] = useState<{ name: string; line: CartLine; index: number } | null>(null);
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(t);
  }, [undo]);

  function removeLine(packId: string, name: string) {
    const removed = remove(packId);
    if (removed) setUndo({ name, ...removed });
  }

  const undoNotice = undo && (
    <p
      role="status"
      className="mb-3 flex items-center justify-between gap-2 rounded-[var(--radius-sm)] bg-bg px-3 py-2 text-sm"
    >
      <span>{undo.name} removed.</span>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        onClick={() => {
          restore(undo.line, undo.index);
          setUndo(null);
        }}
      >
        Undo
      </Button>
    </p>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <CartButton />
      </DialogTrigger>
      <SheetContent side="right" title="Your cart">
        {undoNotice}
        {lines.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <ShoppingBag className="size-12 text-text-muted/80" aria-hidden />
            <p className="text-lg">Your cart is empty.</p>
            <Button asChild onClick={() => setOpen(false)}>
              <Link href="/shop">Shop fresh fruit</Link>
            </Button>
          </div>
        ) : error ? (
          <div className="flex flex-col items-start gap-3" role="alert">
            <p>We couldn&apos;t load the latest prices.</p>
            <Button variant="secondary" onClick={retry}>
              Try again
            </Button>
          </div>
        ) : !priced ? (
          <ul className="flex flex-col gap-3" aria-busy="true" aria-label="Loading cart">
            {lines.map((l) => (
              <li
                key={l.packId}
                className="h-20 animate-pulse rounded-[var(--radius-sm)] bg-border/50"
              />
            ))}
          </ul>
        ) : (
          <div className="flex h-full flex-col">
            {gap && (
              <div className="mb-4 rounded-[var(--radius-sm)] bg-bg p-3 text-sm">
                {gap.gap > 0 ? (
                  <p>
                    Add <strong>{formatLKR(gap.gap)}</strong> more for free delivery
                    <span className="text-text-muted"> (in most areas)</span>.
                  </p>
                ) : (
                  <p className="font-medium text-success">
                    You qualify for free delivery in most areas.
                  </p>
                )}
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-border" aria-hidden>
                  <div
                    className="h-full rounded-full bg-success"
                    style={{ width: `${Math.min(100, (priced.subtotal / gap.limit) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            <ul className="flex flex-1 flex-col divide-y divide-border" data-testid="cart-lines">
              {priced.lines.map((l) => (
                <li key={l.packId} className="flex gap-3 py-3">
                  <div className="relative size-16 shrink-0 overflow-hidden rounded-[var(--radius-sm)] bg-bg">
                    {l.imagePath ? (
                      <Image
                        src={storageUrl(l.imagePath)}
                        alt=""
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    ) : (
                      <span
                        className="flex size-full items-center justify-center font-heading text-2xl font-bold text-text-muted/80"
                        aria-hidden
                      >
                        {l.name.charAt(0)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/shop/${l.slug}`}
                      onClick={() => setOpen(false)}
                      className="font-ui font-semibold hover:underline"
                    >
                      {l.name}
                    </Link>
                    <p className="text-sm text-text-muted">
                      {l.packLabel} · {formatLKR(l.unitPrice)}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div
                        className="inline-flex items-center rounded-full border border-border-strong"
                        role="group"
                        aria-label={`Quantity of ${l.name}`}
                      >
                        {l.quantity === 1 ? (
                          <button
                            type="button"
                            onClick={() => removeLine(l.packId, l.name)}
                            className="inline-flex size-11 items-center justify-center rounded-full"
                            aria-label={`Remove ${l.name}`}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setQuantity(l.packId, l.quantity - 1)}
                            className="inline-flex size-11 items-center justify-center rounded-full"
                            aria-label={`One less ${l.name}`}
                          >
                            <Minus className="size-4" aria-hidden />
                          </button>
                        )}
                        <output className="w-6 text-center font-semibold">{l.quantity}</output>
                        <button
                          type="button"
                          onClick={() => setQuantity(l.packId, l.quantity + 1)}
                          disabled={l.quantity >= l.max}
                          className="inline-flex size-11 items-center justify-center rounded-full disabled:opacity-40"
                          aria-label={`One more ${l.name}`}
                        >
                          <Plus className="size-4" aria-hidden />
                        </button>
                      </div>
                      <span className="font-semibold">{formatLKR(l.lineTotal)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="sticky bottom-0 mt-4 border-t border-border bg-surface-raised pt-4">
              <dl className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <dt>Subtotal</dt>
                  <dd className="font-semibold" data-testid="cart-subtotal">
                    {formatLKR(priced.subtotal)}
                  </dd>
                </div>
                <div className="flex justify-between text-sm text-text-muted">
                  <dt>Delivery</dt>
                  <dd>Worked out at checkout</dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-col gap-2">
                <Button asChild size="lg" onClick={() => setOpen(false)}>
                  <Link href="/checkout">Checkout</Link>
                </Button>
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  Continue shopping
                </Button>
              </div>
            </div>
          </div>
        )}
      </SheetContent>
    </Dialog>
  );
}
