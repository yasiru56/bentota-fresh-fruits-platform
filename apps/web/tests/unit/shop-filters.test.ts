import { describe, expect, it } from "vitest";
import type { Pack, Product } from "@/data/types";
import {
  DEFAULT_FILTERS,
  applyFilters,
  categoryCounts,
  parseFilters,
  serializeFilters,
  sortProducts,
} from "@/lib/shop-filters";

function pack(p: Partial<Pack> = {}): Pack {
  return {
    id: "pk",
    productId: "p",
    label: "1 kg",
    weightGrams: 1000,
    weightIsApprox: false,
    price: 1000,
    trackStock: false,
    availability: "in-stock",
    sortOrder: 0,
    ...p,
  };
}

function product(name: string, p: Partial<Product> = {}): Product {
  return {
    id: name,
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    name,
    category: { id: "c1", slug: "tropical", name: "Tropical" },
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

const mango = product("TJC mango", {
  tags: ["amba"],
  packs: [pack({ price: 900, compareAtPrice: 1050 })],
});
const lemon = product("Lemon", {
  origin: "imported",
  category: { id: "c2", slug: "citrus", name: "Citrus" },
  packs: [pack({ price: 1200, availability: "out" })],
});
const grapes = product("Red grapes", {
  origin: "imported",
  category: { id: "c3", slug: "grapes", name: "Grapes" },
  packs: [pack({ label: "500 g", weightGrams: 500, price: 1100 })],
  featured: true,
});
const melon = product("Store melon", { channel: "store", packs: [pack({ price: 400 })] });
const soon = product("Globe grapes", {
  category: { id: "c3", slug: "grapes", name: "Grapes" },
  packs: [pack({ price: null, availability: "coming-soon" })],
});
const all = [mango, lemon, grapes, melon, soon];

describe("parseFilters / serializeFilters", () => {
  it("reads a full query string", () => {
    const f = parseFilters(
      new URLSearchParams("q=mango&cat=citrus,grapes&origin=local&stock=1&sale=1&sort=price-asc"),
    );
    expect(f).toEqual({
      q: "mango",
      cat: ["citrus", "grapes"],
      origin: "local",
      stock: true,
      sale: true,
      sort: "price-asc",
    });
  });

  it("ignores bad values safely", () => {
    const f = parseFilters(
      new URLSearchParams("origin=mars&sort=cheapest&stock=yes&cat=<x>,citrus"),
    );
    expect(f).toEqual({ ...DEFAULT_FILTERS, cat: ["citrus"] });
  });

  it("drops unknown categories when the list is known", () => {
    expect(parseFilters({ cat: "citrus,nope" }, ["citrus"]).cat).toEqual(["citrus"]);
  });

  it("leaves defaults out of the URL and round-trips", () => {
    expect(serializeFilters(DEFAULT_FILTERS)).toBe("");
    const f = { ...DEFAULT_FILTERS, cat: ["grapes", "citrus"], stock: true, sort: "name" as const };
    const qs = serializeFilters(f);
    expect(qs).toBe("cat=citrus%2Cgrapes&stock=1&sort=name");
    expect(parseFilters(new URLSearchParams(qs))).toEqual({ ...f, cat: ["citrus", "grapes"] });
  });
});

describe("applyFilters", () => {
  it("searches name, category and local names (tags)", () => {
    expect(applyFilters(all, { ...DEFAULT_FILTERS, q: "amba" })).toEqual([mango]);
    expect(applyFilters(all, { ...DEFAULT_FILTERS, q: "citrus" })).toEqual([lemon]);
    expect(applyFilters(all, { ...DEFAULT_FILTERS, q: "RED GRAPE" })).toEqual([grapes]);
  });

  it("filters by type, origin, in stock and on offer", () => {
    expect(applyFilters(all, { ...DEFAULT_FILTERS, cat: ["grapes"] })).toEqual([grapes, soon]);
    expect(applyFilters(all, { ...DEFAULT_FILTERS, origin: "imported" })).toEqual([lemon, grapes]);
    // Sold out, store-only and coming-soon are not "in stock" online.
    expect(applyFilters(all, { ...DEFAULT_FILTERS, stock: true })).toEqual([mango, grapes]);
    expect(applyFilters(all, { ...DEFAULT_FILTERS, sale: true })).toEqual([mango]);
  });

  it("counts fruit types using the other filters only", () => {
    const counts = categoryCounts(all, { ...DEFAULT_FILTERS, cat: ["citrus"], stock: true });
    expect(counts.get("grapes")).toBe(1);
    expect(counts.get("citrus")).toBeUndefined();
    expect(counts.get("tropical")).toBe(1);
  });
});

describe("sortProducts", () => {
  it("price low to high puts unbuyable products last", () => {
    expect(sortProducts(all, "price-asc").map((p) => p.name)).toEqual([
      "TJC mango",
      "Red grapes",
      "Globe grapes",
      "Lemon",
      "Store melon",
    ]);
  });

  it("price high to low keeps unbuyable products last", () => {
    expect(
      sortProducts(all, "price-desc")
        .map((p) => p.name)
        .slice(0, 2),
    ).toEqual(["Red grapes", "TJC mango"]);
  });

  it("price per kg compares fairly across pack sizes", () => {
    // Grapes 500 g at 1,100 = 2,200/kg; mango 1 kg at 900 = 900/kg.
    expect(sortProducts([grapes, mango], "per-kg").map((p) => p.name)).toEqual([
      "TJC mango",
      "Red grapes",
    ]);
  });

  it("featured puts featured first, then buyable", () => {
    expect(sortProducts(all, "featured")[0].name).toBe("Red grapes");
    expect(sortProducts(all, "featured").at(-1)?.name).toBe("Globe grapes");
  });
});
