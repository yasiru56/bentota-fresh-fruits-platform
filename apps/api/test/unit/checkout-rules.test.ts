import { describe, expect, it } from "vitest";
import type { Pack, Product } from "../../src/domain/types.ts";
import type { HoursSettings } from "../../src/domain/settings-schemas.ts";
import {
  candidateDates,
  deliveryOptions,
  formatDate,
  pickupOptions,
  slotOpen,
} from "../../src/domain/delivery-rules.ts";
import { formatLkMobile, normalizeLkMobile } from "../../src/domain/phone.ts";
import { deliveryFee, freeDeliveryGap, orderTotals, priceCart } from "../../src/domain/pricing.ts";

function pack(p: Partial<Pack> = {}): Pack {
  return {
    id: "pk1",
    productId: "p1",
    label: "1 kg",
    weightGrams: 1000,
    weightIsApprox: false,
    price: 850,
    trackStock: false,
    availability: "in-stock",
    sortOrder: 0,
    ...p,
  };
}

function product(p: Partial<Product> = {}): Product {
  return {
    id: "p1",
    slug: "rambutan",
    name: "Rambutan",
    category: { id: "c", slug: "tropical", name: "Tropical" },
    origin: "local",
    tags: [],
    channel: "both",
    packs: [pack()],
    images: [],
    description: "",
    nutrition: [],
    seasonMonths: [],
    featured: false,
    ...p,
  };
}

describe("priceCart", () => {
  it("prices lines from the catalogue, never from the cart", () => {
    const cart = priceCart([{ productId: "p1", packId: "pk1", quantity: 2 }], [product()], 10);
    expect(cart.subtotal).toBe(1700);
    expect(cart.itemCount).toBe(2);
    expect(cart.lines[0]).toMatchObject({ unitPrice: 850, lineTotal: 1700, name: "Rambutan" });
  });

  it("drops removed and unavailable items with a reason", () => {
    const sold = product({
      id: "p2",
      name: "Lemon",
      packs: [pack({ id: "pk2", productId: "p2", availability: "out" })],
    });
    const store = product({
      id: "p3",
      name: "Wood apple",
      channel: "store",
      packs: [pack({ id: "pk3", productId: "p3" })],
    });
    const cart = priceCart(
      [
        { productId: "gone", packId: "x", quantity: 1 },
        { productId: "p2", packId: "pk2", quantity: 1 },
        { productId: "p3", packId: "pk3", quantity: 1 },
      ],
      [sold, store],
      10,
    );
    expect(cart.lines).toEqual([]);
    expect(cart.issues.map((i) => i.kind)).toEqual(["removed", "unavailable", "unavailable"]);
  });

  it("reduces quantity to the stock count", () => {
    const counted = product({
      packs: [pack({ trackStock: true, stockQty: 3, availability: "low" })],
    });
    const cart = priceCart([{ productId: "p1", packId: "pk1", quantity: 5 }], [counted], 10);
    expect(cart.lines[0].quantity).toBe(3);
    expect(cart.issues).toEqual([
      { kind: "reduced", name: "Rambutan", packLabel: "1 kg", quantity: 3 },
    ]);
  });
});

describe("totals", () => {
  const zone = { fee: 300, minOrder: 2000, freeOver: 6000 };

  it("adds the delivery fee below the free-delivery limit", () => {
    expect(orderTotals(3000, { method: "delivery", zone })).toEqual({
      subtotal: 3000,
      discount: 0,
      deliveryFee: 300,
      total: 3300,
      belowMinimum: 0,
    });
  });

  it("is free at or above the limit", () => {
    expect(deliveryFee(zone, 6000)).toBe(0);
    expect(orderTotals(6500, { method: "delivery", zone }).total).toBe(6500);
  });

  it("reports how far below the minimum order a cart is", () => {
    expect(orderTotals(1500, { method: "delivery", zone }).belowMinimum).toBe(500);
  });

  it("pickup has no fee and no minimum", () => {
    expect(orderTotals(500, { method: "pickup" })).toMatchObject({
      deliveryFee: 0,
      total: 500,
      belowMinimum: 0,
    });
  });

  it("a discount never exceeds the subtotal", () => {
    expect(orderTotals(1000, { method: "pickup" }, 5000)).toMatchObject({
      discount: 1000,
      total: 0,
    });
  });

  it("shows the gap to the lowest free-delivery limit", () => {
    expect(
      freeDeliveryGap(3800, [{ freeOver: 6000 }, { freeOver: 5000 }, { freeOver: null }]),
    ).toEqual({
      gap: 1200,
      limit: 5000,
    });
    expect(freeDeliveryGap(100, [{ freeOver: null }])).toBeNull();
  });
});

describe("delivery dates and slots (Sri Lanka time)", () => {
  // 2026-11-30 is a Monday. 03:30 UTC = 09:00 in Colombo.
  const now = new Date("2026-11-30T03:30:00Z");
  const morning = { id: "m", label: "9–12", start: "09:00", end: "12:00", cutoffHours: 2 };
  const afternoon = { id: "a", label: "14–17", start: "14:00", end: "17:00", cutoffHours: 2 };

  it("lists only delivery days that aren't closed", () => {
    expect(candidateDates([1, 3], ["2026-12-02"], 7, now)).toEqual(["2026-11-30"]);
  });

  it("closes a slot at its cut-off", () => {
    expect(slotOpen(morning, "2026-11-30", now)).toBe(false); // starts now
    expect(slotOpen(afternoon, "2026-11-30", now)).toBe(true); // cut-off 12:00
    expect(slotOpen(afternoon, "2026-11-30", new Date("2026-11-30T06:31:00Z"))).toBe(false); // 12:01
  });

  it("offers today's later slots and tomorrow's", () => {
    const opts = deliveryOptions(
      { days: [0, 1, 2, 3, 4, 5, 6], slots: [morning, afternoon] },
      [],
      2,
      now,
    );
    expect(opts).toEqual([
      { date: "2026-11-30", slots: [afternoon] },
      { date: "2026-12-01", slots: [morning, afternoon] },
    ]);
  });

  it("pickup times respect opening hours and notice", () => {
    const hours: HoursSettings = {
      weekly: [0, 1, 2, 3, 4, 5, 6].map((day) => ({
        day,
        open: "08:00",
        close: "11:00",
        closed: false,
      })),
      closedDates: [],
    };
    const opts = pickupOptions(hours, 1, 60, now);
    expect(opts).toEqual([{ date: "2026-11-30", times: ["10:00", "10:30"] }]);
  });

  it("formats dates without shifting the day", () => {
    expect(formatDate("2026-11-30")).toMatch(/Mon.*30.*Nov/);
  });
});

describe("Sri Lankan mobile numbers", () => {
  it("accepts common ways of writing them", () => {
    for (const input of [
      "077 123 4567",
      "0771234567",
      "+94 77 123 4567",
      "94771234567",
      "771234567",
      "077-123-4567",
    ]) {
      expect(normalizeLkMobile(input), input).toBe("+94771234567");
    }
  });

  it("rejects landlines and wrong lengths", () => {
    expect(normalizeLkMobile("011 234 5678")).toBeNull();
    expect(normalizeLkMobile("077 123 456")).toBeNull();
    expect(normalizeLkMobile("")).toBeNull();
  });

  it("formats for display", () => {
    expect(formatLkMobile("+94771234567")).toBe("077 123 4567");
  });
});
