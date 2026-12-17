import { describe, expect, it } from "vitest";
import type { Pack } from "../../src/domain/types.ts";
import { formatLKR } from "../../src/domain/money.ts";
import {
  bestAvailability,
  cardPack,
  discountPercent,
  isBuyable,
  maxQuantity,
  pricePerKg,
} from "../../src/domain/packs.ts";

function pack(overrides: Partial<Pack> = {}): Pack {
  return {
    id: "p1",
    productId: "prod1",
    label: "1 kg",
    weightGrams: 1000,
    weightIsApprox: false,
    price: 850,
    trackStock: false,
    availability: "in-stock",
    sortOrder: 0,
    ...overrides,
  };
}

describe("formatLKR", () => {
  it("formats whole rupees with separators", () => {
    expect(formatLKR(1650)).toBe("LKR 1,650");
    expect(formatLKR(0)).toBe("LKR 0");
  });
  it("rejects fractions", () => {
    expect(() => formatLKR(10.5)).toThrow();
  });
});

describe("pricePerKg", () => {
  it("matches the plan example: 500 g at LKR 450 is LKR 900 / kg", () => {
    expect(pricePerKg(pack({ weightGrams: 500, price: 450 }))).toBe(900);
  });
  it("rounds to the nearest rupee", () => {
    expect(pricePerKg(pack({ weightGrams: 180, price: 280 }))).toBe(1556);
  });
  it("is null without a price", () => {
    expect(pricePerKg(pack({ price: null }))).toBeNull();
  });
});

describe("discountPercent", () => {
  it("matches the plan example: 1,000 → 850 is 15%", () => {
    expect(discountPercent(pack({ price: 850, compareAtPrice: 1000 }))).toBe(15);
  });
  it("is null when not on sale", () => {
    expect(discountPercent(pack())).toBeNull();
    expect(discountPercent(pack({ compareAtPrice: 800 }))).toBeNull();
  });
});

describe("availability", () => {
  it("only in-stock and low packs with a price can be bought", () => {
    expect(isBuyable(pack())).toBe(true);
    expect(isBuyable(pack({ availability: "low" }))).toBe(true);
    expect(isBuyable(pack({ availability: "out" }))).toBe(false);
    expect(isBuyable(pack({ price: null, availability: "coming-soon" }))).toBe(false);
  });
  it("a product shows the best status among its packs", () => {
    expect(bestAvailability([pack({ availability: "out" }), pack({ availability: "low" })])).toBe(
      "low",
    );
    expect(bestAvailability([pack({ availability: "coming-soon" })])).toBe("coming-soon");
    expect(bestAvailability([])).toBe("out");
  });
});

describe("cardPack", () => {
  it("shows the cheapest buyable pack and marks 'From'", () => {
    const small = pack({ id: "s", weightGrams: 500, price: 450 });
    const big = pack({ id: "b", price: 850 });
    expect(cardPack([big, small])).toEqual({ pack: small, hasMore: true });
  });
  it("skips sold-out packs when another can be bought", () => {
    const cheapOut = pack({ id: "c", price: 300, availability: "out" });
    const ok = pack({ id: "o", price: 900 });
    expect(cardPack([cheapOut, ok])?.pack.id).toBe("o");
  });
  it("falls back to a priced pack when nothing can be bought", () => {
    const out = pack({ id: "o", availability: "out" });
    expect(cardPack([out])).toEqual({ pack: out, hasMore: false });
  });
});

describe("maxQuantity", () => {
  it("uses the stock count when counted", () => {
    expect(maxQuantity(pack({ trackStock: true, stockQty: 3 }))).toBe(3);
  });
  it("caps counted stock at the per-line limit", () => {
    expect(maxQuantity(pack({ trackStock: true, stockQty: 50 }))).toBe(10);
  });
  it("uses the per-line limit when not counted", () => {
    expect(maxQuantity(pack())).toBe(10);
  });
});
