/**
 * Pricing engine (plan v3 §12.3, ADR-15). Pure functions used in the browser
 * for display AND on the server for the real total, so the two always agree.
 * Money is whole rupees.
 */
import type { Product, Rupees } from "./types.ts";
import { isBuyable, maxQuantity } from "./packs.ts";

export interface CartLine {
  productId: string;
  packId: string;
  quantity: number;
}

export interface PricedLine extends CartLine {
  slug: string;
  name: string;
  packLabel: string;
  imagePath: string | null;
  unitPrice: Rupees;
  lineTotal: Rupees;
  /** Most the customer may order of this pack. */
  max: number;
}

export type CartIssue =
  | { kind: "removed"; name: string }
  | { kind: "unavailable"; name: string; packLabel: string }
  | { kind: "reduced"; name: string; packLabel: string; quantity: number };

export interface PricedCart {
  lines: PricedLine[];
  subtotal: Rupees;
  /** Lines that were dropped or changed, with the reason, so the UI can explain. */
  issues: CartIssue[];
  itemCount: number;
}

/**
 * Prices the cart against the live catalogue. Items that no longer exist or
 * can't be bought online are dropped; quantities above the limit are reduced.
 */
export function priceCart(lines: CartLine[], products: Product[], maxPerLine: number): PricedCart {
  const byId = new Map(products.map((p) => [p.id, p]));
  const priced: PricedLine[] = [];
  const issues: CartIssue[] = [];

  for (const line of lines) {
    const product = byId.get(line.productId);
    const pack = product?.packs.find((p) => p.id === line.packId);
    if (!product || !pack) {
      issues.push({ kind: "removed", name: product?.name ?? "An item" });
      continue;
    }
    if (!isBuyable(pack) || product.channel === "store" || pack.price === null) {
      issues.push({ kind: "unavailable", name: product.name, packLabel: pack.label });
      continue;
    }
    const max = maxQuantity(pack, maxPerLine);
    let quantity = Math.max(1, Math.floor(line.quantity));
    if (quantity > max) {
      quantity = max;
      issues.push({ kind: "reduced", name: product.name, packLabel: pack.label, quantity });
    }
    priced.push({
      productId: product.id,
      packId: pack.id,
      quantity,
      slug: product.slug,
      name: product.name,
      packLabel: pack.label,
      imagePath: product.images[0]?.path ?? null,
      unitPrice: pack.price,
      lineTotal: pack.price * quantity,
      max,
    });
  }

  return {
    lines: priced,
    subtotal: priced.reduce((sum, l) => sum + l.lineTotal, 0),
    issues,
    itemCount: priced.reduce((sum, l) => sum + l.quantity, 0),
  };
}

export interface FeeZone {
  fee: Rupees;
  minOrder: Rupees;
  freeOver: Rupees | null;
}

/** Delivery fee for a zone; free at or above its free-delivery limit (§12.3 step 5). */
export function deliveryFee(zone: FeeZone, subtotalAfterDiscount: Rupees): Rupees {
  if (zone.freeOver !== null && subtotalAfterDiscount >= zone.freeOver) return 0;
  return zone.fee;
}

export interface Totals {
  subtotal: Rupees;
  discount: Rupees;
  deliveryFee: Rupees;
  total: Rupees;
  /** How much more is needed to reach the zone's minimum order (0 when met). */
  belowMinimum: Rupees;
}

export function orderTotals(
  subtotal: Rupees,
  fulfilment: { method: "pickup" } | { method: "delivery"; zone: FeeZone },
  discount: Rupees = 0,
): Totals {
  const safeDiscount = Math.min(Math.max(0, Math.round(discount)), subtotal);
  const afterDiscount = subtotal - safeDiscount;
  const fee = fulfilment.method === "delivery" ? deliveryFee(fulfilment.zone, afterDiscount) : 0;
  const belowMinimum =
    fulfilment.method === "delivery" ? Math.max(0, fulfilment.zone.minOrder - afterDiscount) : 0;
  return {
    subtotal,
    discount: safeDiscount,
    deliveryFee: fee,
    total: afterDiscount + fee,
    belowMinimum,
  };
}

/** "Add LKR 1,200 more for free delivery": the gap to the lowest free-delivery limit. */
export function freeDeliveryGap(
  subtotal: Rupees,
  zones: { freeOver: Rupees | null }[],
): { gap: Rupees; limit: Rupees } | null {
  const limits = zones.map((z) => z.freeOver).filter((v): v is number => v !== null);
  if (limits.length === 0) return null;
  const limit = Math.min(...limits);
  return { gap: Math.max(0, limit - subtotal), limit };
}
