/**
 * Pack rules (plan v3 §12.1): price per kg, sale percentage, the "From" price
 * on cards and the quantity limit per cart line. Pure functions — used in the
 * browser and on the server.
 */
import { site } from "@/config/site";
import type { Availability, Pack, Rupees } from "@/data/types";

/** Price per kg, rounded to the nearest rupee. null when the pack has no price. */
export function pricePerKg(pack: Pick<Pack, "price" | "weightGrams">): Rupees | null {
  if (pack.price === null || pack.weightGrams <= 0) return null;
  return Math.round((pack.price * 1000) / pack.weightGrams);
}

/** "-15%" badge value, or null when the pack is not on sale. */
export function discountPercent(pack: Pick<Pack, "price" | "compareAtPrice">): number | null {
  const { price, compareAtPrice } = pack;
  if (price === null || !compareAtPrice || compareAtPrice <= price) return null;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

export function isBuyable(pack: Pick<Pack, "price" | "availability">): boolean {
  return pack.price !== null && (pack.availability === "in-stock" || pack.availability === "low");
}

/** Best first: what a product's overall badge shows (§12.1). */
const AVAILABILITY_RANK: Record<Availability, number> = {
  "in-stock": 0,
  low: 1,
  out: 2,
  "coming-soon": 3,
};

export function bestAvailability(packs: Pick<Pack, "availability">[]): Availability {
  if (packs.length === 0) return "out";
  return packs.reduce<Availability>(
    (best, p) =>
      AVAILABILITY_RANK[p.availability] < AVAILABILITY_RANK[best] ? p.availability : best,
    "coming-soon",
  );
}

/**
 * The pack a product card shows: the cheapest buyable pack, else the cheapest
 * priced pack, else the first pack. `hasMore` turns the price into "From …".
 */
export function cardPack<P extends Pick<Pack, "price" | "availability">>(
  packs: P[],
): { pack: P; hasMore: boolean } | null {
  if (packs.length === 0) return null;
  const byPrice = (a: P, b: P) => (a.price ?? Infinity) - (b.price ?? Infinity);
  const buyable = packs.filter(isBuyable).sort(byPrice);
  const priced = packs.filter((p) => p.price !== null).sort(byPrice);
  const pack = buyable[0] ?? priced[0] ?? packs[0];
  return { pack, hasMore: packs.length > 1 };
}

/**
 * Max quantity for one cart line: the stock count when counted, capped by the
 * per-line limit from Admin → Settings → Order rules.
 */
export function maxQuantity(
  pack: Pick<Pack, "trackStock" | "stockQty">,
  limit: number = site.stock.maxQtyPerLine,
): number {
  if (pack.trackStock) return Math.min(pack.stockQty ?? 0, limit);
  return limit;
}
