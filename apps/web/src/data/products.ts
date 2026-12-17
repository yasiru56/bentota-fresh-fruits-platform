import { cacheTag } from "next/cache";
import { publicData } from "./api";
import type { Product } from "./types";

/** Cache tags. Admin saves call `updateTag()` with these. */
export const CATALOGUE_TAG = "catalogue";

/**
 * All visible products with their packs, ordered by fruit type then name.
 * With ~50 products the Shop loads everything once and filters in the browser.
 */
export async function listProducts(): Promise<Product[]> {
  "use cache";
  cacheTag(CATALOGUE_TAG);
  const data = await publicData<{ products: Product[] }>("/v1/catalogue/products", {
    products: [],
  });
  return data.products;
}

/** One visible product by its web address, or null. */
export async function getProductBySlug(slug: string): Promise<Product | null> {
  "use cache";
  cacheTag(CATALOGUE_TAG);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null;
  const data = await publicData<{ product: Product | null }>(`/v1/catalogue/products/${slug}`, {
    product: null,
  });
  return data.product;
}

export interface CategorySummary {
  id: string;
  slug: string;
  name: string;
  count: number;
}

/** Fruit types that have at least one visible product, in shop order. */
export async function listCategories(): Promise<CategorySummary[]> {
  const products = await listProducts();
  const map = new Map<string, CategorySummary>();
  for (const p of products) {
    const c = map.get(p.category.id) ?? { ...p.category, count: 0 };
    c.count++;
    map.set(c.id, c);
  }
  return [...map.values()];
}
