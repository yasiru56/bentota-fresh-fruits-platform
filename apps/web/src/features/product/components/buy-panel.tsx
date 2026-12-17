"use client";

import { Bell, MapPin, Minus, Plus, Share2, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { isEnabled } from "@/config/features";
import type { Product } from "@/data/types";
import { useAddToCart } from "@/features/cart/components/add-to-cart";
import { AvailabilityBadge } from "@/features/catalogue/components/availability-badge";
import { cn } from "@/lib/cn";
import { formatLKR } from "@/lib/money";
import { discountPercent, isBuyable, maxQuantity, pricePerKg } from "@/lib/packs";
import { whatsappLink } from "@/lib/whatsapp";

/**
 * Buying panel (plan v3 §12.2): pack buttons, price and price per kg, sale
 * badge, availability, quantity, WhatsApp ordering and sharing. "Add to
 * cart" joins here when the cart is switched on (Sprint 3).
 */
export function BuyPanel({
  product,
  whatsapp,
  maxPerLine,
  mapUrl,
}: {
  product: Product;
  whatsapp: string;
  maxPerLine: number;
  mapUrl: string;
}) {
  const addToCart = useAddToCart();
  const firstBuyable = product.packs.findIndex(isBuyable);
  const [packIndex, setPackIndex] = useState(Math.max(0, firstBuyable));
  const [qty, setQty] = useState(1);
  const pack = product.packs[packIndex];
  const max = maxQuantity(pack, maxPerLine);
  const buyable = isBuyable(pack) && product.channel !== "store";
  const off = discountPercent(pack);
  const perKg = pricePerKg(pack);
  const quantity = Math.min(qty, Math.max(1, max));

  const orderText = `Hello! I'd like to order ${quantity} × ${product.name} (${pack.label})${
    pack.price !== null ? ` at ${formatLKR(pack.price)} each` : ""
  }.`;
  const orderLink = whatsappLink(whatsapp, orderText);
  const notifyLink = whatsappLink(
    whatsapp,
    `Hello! Please tell me when ${product.name} (${pack.label}) is back in stock.`,
  );
  const askLink = whatsappLink(
    whatsapp,
    `Hello! What is the price of ${product.name} (${pack.label})?`,
  );

  async function share() {
    const url = window.location.href.split("?")[0];
    const data = { title: product.name, text: `${product.name} at our fruit shop`, url };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy the link.");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {product.packs.length > 1 && (
        <fieldset>
          <legend className="mb-2 font-ui font-bold">Choose a pack</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup">
            {product.packs.map((p, i) => {
              const active = i === packIndex;
              const unavailable = !isBuyable(p);
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setPackIndex(i);
                    setQty(1);
                  }}
                  className={cn(
                    "min-h-11 rounded-full border px-4 font-ui font-semibold",
                    active
                      ? "border-primary bg-primary text-on-primary"
                      : "border-border-strong bg-surface hover:bg-bg",
                    unavailable && !active && "text-text-muted line-through decoration-1",
                  )}
                >
                  {p.label}
                  {unavailable && <span className="sr-only"> (not available)</span>}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <div>
        {pack.price === null ? (
          <p className="font-heading text-3xl font-bold">Price coming soon</p>
        ) : (
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-heading text-4xl font-bold" data-testid="price">
              {formatLKR(pack.price)}
            </span>
            <span className="text-text-muted">· {pack.label}</span>
            {pack.compareAtPrice && (
              <s className="text-lg text-text-muted">
                <span className="sr-only">was </span>
                {formatLKR(pack.compareAtPrice)}
              </s>
            )}
            {off !== null && (
              <span className="rounded-full bg-sale px-2 py-0.5 text-sm font-semibold text-on-sale">
                -{off}%
              </span>
            )}
          </p>
        )}
        {perKg !== null && (
          <p className="mt-1 text-sm text-text-muted">
            {pack.weightIsApprox ? "≈ " : ""}
            {formatLKR(perKg)} / kg
            {pack.weightIsApprox && " (weight varies a little by piece)"}
          </p>
        )}
        <div className="mt-3">
          <AvailabilityBadge
            availability={pack.availability}
            channel={product.channel}
            stockQty={pack.trackStock ? pack.stockQty : undefined}
            className="text-sm"
          />
        </div>
      </div>

      {buyable && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-ui font-bold" id="qty-label">
            Quantity
          </span>
          <div
            className="inline-flex items-center rounded-full border border-border-strong bg-surface"
            role="group"
            aria-labelledby="qty-label"
          >
            <button
              type="button"
              onClick={() => setQty(Math.max(1, quantity - 1))}
              disabled={quantity <= 1}
              className="inline-flex size-11 items-center justify-center rounded-full disabled:opacity-40"
              aria-label="One less"
            >
              <Minus className="size-4" aria-hidden />
            </button>
            <output className="w-8 text-center font-semibold" aria-live="polite">
              {quantity}
            </output>
            <button
              type="button"
              onClick={() => setQty(Math.min(max, quantity + 1))}
              disabled={quantity >= max}
              className="inline-flex size-11 items-center justify-center rounded-full disabled:opacity-40"
              aria-label="One more"
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </div>
          {pack.price !== null && quantity > 1 && (
            <span className="text-text-muted">= {formatLKR(pack.price * quantity)}</span>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        {product.channel === "store" ? (
          mapUrl && (
            <Button asChild size="lg" variant="secondary">
              <a href={mapUrl} target="_blank" rel="noreferrer">
                <MapPin className="size-5" aria-hidden /> Visit our shop
              </a>
            </Button>
          )
        ) : buyable ? (
          <>
            {isEnabled("cart") && (
              <Button
                type="button"
                size="lg"
                onClick={() =>
                  addToCart(
                    {
                      productId: product.id,
                      packId: pack.id,
                      name: product.name,
                      packLabel: pack.label,
                    },
                    quantity,
                    max,
                  )
                }
              >
                <ShoppingBag className="size-5" aria-hidden /> Add to cart
              </Button>
            )}
            {orderLink && (
              <Button asChild size="lg" variant={isEnabled("cart") ? "secondary" : "whatsapp"}>
                <a href={orderLink} target="_blank" rel="noreferrer">
                  Order on WhatsApp
                </a>
              </Button>
            )}
          </>
        ) : pack.price === null ? (
          askLink && (
            <Button asChild size="lg" variant="secondary">
              <a href={askLink} target="_blank" rel="noreferrer">
                Ask on WhatsApp
              </a>
            </Button>
          )
        ) : (
          notifyLink && (
            <Button asChild size="lg" variant="secondary">
              <a href={notifyLink} target="_blank" rel="noreferrer">
                <Bell className="size-5" aria-hidden /> Notify me on WhatsApp
              </a>
            </Button>
          )
        )}
        <Button type="button" size="lg" variant="ghost" onClick={share}>
          <Share2 className="size-5" aria-hidden /> Share
        </Button>
      </div>
    </div>
  );
}
