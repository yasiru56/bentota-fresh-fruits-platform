/**
 * Shop search, filters and sort kept in the URL (plan v3 §12.4).
 * Pure functions: parse a query string, filter and sort products, and write
 * the state back to a clean query string (defaults are left out).
 */
import type { Product } from "@/data/types";
import { bestAvailability, cardPack, discountPercent, isBuyable, pricePerKg } from "./packs";

export const SORTS = {
  featured: "Featured",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  "per-kg": "Price per kg: low to high",
  name: "Name A–Z",
} as const;
export type SortKey = keyof typeof SORTS;

export interface ShopFilters {
  q: string;
  cat: string[];
  origin: "" | "local" | "imported";
  stock: boolean;
  sale: boolean;
  sort: SortKey;
}

export const DEFAULT_FILTERS: ShopFilters = {
  q: "",
  cat: [],
  origin: "",
  stock: false,
  sale: false,
  sort: "featured",
};

type Params = URLSearchParams | Record<string, string | string[] | undefined>;

function get(params: Params, key: string): string {
  if (params instanceof URLSearchParams) return params.get(key) ?? "";
  const v = params[key];
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

/** Bad or unknown values are ignored, never an error. */
export function parseFilters(params: Params, validCats?: string[]): ShopFilters {
  const q = get(params, "q").trim().slice(0, 60);
  let cat = get(params, "cat")
    .split(",")
    .map((c) => c.trim())
    .filter((c) => /^[a-z0-9-]+$/.test(c));
  if (validCats) cat = cat.filter((c) => validCats.includes(c));
  const origin = get(params, "origin");
  const sort = get(params, "sort");
  return {
    q,
    cat: [...new Set(cat)],
    origin: origin === "local" || origin === "imported" ? origin : "",
    stock: get(params, "stock") === "1",
    sale: get(params, "sale") === "1",
    sort: sort in SORTS ? (sort as SortKey) : "featured",
  };
}

/** Query string without defaults, e.g. "cat=citrus&stock=1". */
export function serializeFilters(f: ShopFilters): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.cat.length) p.set("cat", [...f.cat].sort().join(","));
  if (f.origin) p.set("origin", f.origin);
  if (f.stock) p.set("stock", "1");
  if (f.sale) p.set("sale", "1");
  if (f.sort !== "featured") p.set("sort", f.sort);
  return p.toString();
}

const normalize = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

export function matchesSearch(p: Product, q: string): boolean {
  if (!q) return true;
  const hay = normalize(
    [p.name, p.category.name, p.origin, p.origin === "local" ? "sri lanka" : "", ...p.tags].join(
      " ",
    ),
  );
  return normalize(q)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word));
}

export function isInStock(p: Product): boolean {
  return p.channel !== "store" && p.packs.some(isBuyable);
}

export function isOnSale(p: Product): boolean {
  return p.packs.some((pack) => discountPercent(pack) !== null);
}

/** Everything except the category filter (so category counts stay useful). */
function matchesNonCategory(p: Product, f: ShopFilters): boolean {
  return (
    matchesSearch(p, f.q) &&
    (!f.origin || p.origin === f.origin) &&
    (!f.stock || isInStock(p)) &&
    (!f.sale || isOnSale(p))
  );
}

export function applyFilters(products: Product[], f: ShopFilters): Product[] {
  return products.filter(
    (p) => matchesNonCategory(p, f) && (f.cat.length === 0 || f.cat.includes(p.category.slug)),
  );
}

/** How many products each fruit type would show with the other filters applied. */
export function categoryCounts(products: Product[], f: ShopFilters): Map<string, number> {
  const counts = new Map<string, number>();
  for (const p of products) {
    if (!matchesNonCategory(p, f)) continue;
    counts.set(p.category.slug, (counts.get(p.category.slug) ?? 0) + 1);
  }
  return counts;
}

/** Price used for sorting: the pack a card shows. Unbuyable products go last. */
function sortPrice(p: Product, perKg: boolean): number {
  const shown = cardPack(p.packs);
  if (!shown || !isInStock(p)) return Infinity;
  if (perKg) {
    const values = p.packs.filter(isBuyable).map((pk) => pricePerKg(pk) ?? Infinity);
    return Math.min(...values);
  }
  return shown.pack.price ?? Infinity;
}

export function sortProducts(products: Product[], sort: SortKey): Product[] {
  const list = [...products];
  const rank = (p: Product) =>
    ({ "in-stock": 0, low: 0, out: 1, "coming-soon": 2 })[bestAvailability(p.packs)];
  switch (sort) {
    case "price-asc":
      return list.sort(
        (a, b) => sortPrice(a, false) - sortPrice(b, false) || a.name.localeCompare(b.name),
      );
    case "price-desc":
      return list.sort((a, b) => {
        const pa = sortPrice(a, false);
        const pb = sortPrice(b, false);
        if (pa === Infinity || pb === Infinity) return pa === pb ? 0 : pa === Infinity ? 1 : -1;
        return pb - pa || a.name.localeCompare(b.name);
      });
    case "per-kg":
      return list.sort(
        (a, b) => sortPrice(a, true) - sortPrice(b, true) || a.name.localeCompare(b.name),
      );
    case "name":
      return list.sort((a, b) => a.name.localeCompare(b.name));
    default:
      // Featured first, then buyable, then category order (the list's original order).
      return list
        .map((p, i) => ({ p, i }))
        .sort(
          (a, b) =>
            Number(b.p.featured) - Number(a.p.featured) || rank(a.p) - rank(b.p) || a.i - b.i,
        )
        .map(({ p }) => p);
  }
}
