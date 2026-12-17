import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/data/types";
import { storageUrl } from "@/lib/images";
import { formatLKR } from "@/lib/money";
import { isEnabled } from "@/config/features";
import { QuickAddButton } from "@/features/cart/components/add-to-cart";
import {
  bestAvailability,
  cardPack,
  discountPercent,
  isBuyable,
  maxQuantity,
  pricePerKg,
} from "@/lib/packs";
import { AvailabilityBadge } from "./availability-badge";

/**
 * Product card (plan v3 §15.2). The whole card opens the product page; the
 * Add button arrives with the cart (Sprint 3).
 */
export function ProductCard({
  product,
  priority = false,
}: {
  product: Product;
  priority?: boolean;
}) {
  const shown = cardPack(product.packs);
  if (!shown) return null;
  const { pack, hasMore } = shown;
  const perKg = pricePerKg(pack);
  const off = discountPercent(pack);
  const photo = product.images[0];

  return (
    <article
      className="group relative flex w-full flex-col overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface transition hover:border-border-strong hover:shadow-md"
      data-testid="product-card"
    >
      <div className="relative aspect-square overflow-hidden bg-bg">
        {photo ? (
          <Image
            src={storageUrl(photo.path)}
            alt={photo.alt}
            fill
            sizes="(min-width: 1280px) 22vw, (min-width: 640px) 30vw, 46vw"
            priority={priority}
            className="object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <span
            className="flex size-full items-center justify-center font-heading text-5xl font-bold text-text-muted/80"
            aria-hidden
          >
            {product.name.charAt(0)}
          </span>
        )}
        <span className="absolute top-2 left-2 rounded-full bg-surface px-2 py-0.5 text-xs font-medium">
          {product.origin === "local" ? "Local" : "Imported"}
        </span>
        {off !== null && (
          <span className="absolute top-2 right-2 rounded-full bg-sale px-2 py-0.5 text-xs font-semibold text-on-sale">
            -{off}%
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-xs text-text-muted">{product.category.name}</p>
        <h3 className="line-clamp-2 font-ui text-base leading-snug font-semibold">
          <Link href={`/shop/${product.slug}`} className="after:absolute after:inset-0">
            {product.name}
          </Link>
        </h3>

        {pack.price === null ? (
          <p className="text-sm text-text-muted">Price coming soon</p>
        ) : (
          <p className="text-sm">
            <span className="font-semibold">
              {hasMore ? "From " : ""}
              {formatLKR(pack.price)}
            </span>{" "}
            <span className="text-text-muted">· {pack.label}</span>
            {pack.compareAtPrice && (
              <>
                {" "}
                <s className="text-text-muted">
                  <span className="sr-only">was </span>
                  {formatLKR(pack.compareAtPrice)}
                </s>
              </>
            )}
          </p>
        )}
        {perKg !== null && (
          <p className="text-xs text-text-muted">
            {pack.weightIsApprox ? "≈ " : ""}
            {formatLKR(perKg)} / kg
          </p>
        )}

        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <AvailabilityBadge
            availability={bestAvailability(product.packs)}
            channel={product.channel}
            stockQty={pack.trackStock ? pack.stockQty : undefined}
          />
          {isEnabled("cart") &&
            product.packs.length === 1 &&
            product.channel !== "store" &&
            isBuyable(pack) && (
              <QuickAddButton
                productId={product.id}
                packId={pack.id}
                name={product.name}
                packLabel={pack.label}
                max={maxQuantity(pack)}
              />
            )}
        </div>
      </div>
    </article>
  );
}
