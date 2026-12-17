import "server-only";
import { ApiError, api } from "@/data/api";
import type { Availability } from "@/data/types";

/** Admin reads run as the logged-in staff member, never cached. */

export interface AdminCategory {
  id: string;
  slug: string;
  name: string;
  sortOrder: number;
  productCount: number;
}

export async function listCategories(): Promise<AdminCategory[]> {
  const { categories } = await api<{ categories: AdminCategory[] }>("/v1/admin/categories", {
    auth: true,
  });
  return categories;
}

export interface AdminPack {
  id: string;
  label: string;
  weightGrams: number;
  weightIsApprox: boolean;
  price: number | null;
  compareAtPrice: number | null;
  trackStock: boolean;
  stockQty: number | null;
  availability: Availability;
  active: boolean;
  sortOrder: number;
}

export interface AdminImage {
  id: string;
  path: string;
  alt: string;
  sortOrder: number;
}

export interface AdminProduct {
  id: string;
  slug: string;
  name: string;
  categoryId: string;
  categoryName: string;
  origin: "imported" | "local";
  channel: "online" | "store" | "both";
  tags: string[];
  description: string;
  originStory: string;
  storageTips: string;
  nutrition: string[];
  seasonMonths: number[];
  featured: boolean;
  active: boolean;
  archivedAt: string | null;
  isSample: boolean;
  updatedAt: string;
  packs: AdminPack[];
  images: AdminImage[];
}

export type ProductStatusFilter = "live" | "hidden" | "archived" | "all";

export async function listAdminProducts(filters: {
  q?: string;
  categoryId?: string;
  status?: ProductStatusFilter;
}): Promise<AdminProduct[]> {
  const params = new URLSearchParams({ status: filters.status ?? "live" });
  if (filters.q) params.set("q", filters.q);
  if (filters.categoryId) params.set("categoryId", filters.categoryId);
  const { products } = await api<{ products: AdminProduct[] }>(`/v1/admin/products?${params}`, {
    auth: true,
  });
  return products;
}

export async function getAdminProduct(productId: string): Promise<AdminProduct | null> {
  if (!/^[0-9a-f-]{36}$/i.test(productId)) return null;
  try {
    const { product } = await api<{ product: AdminProduct }>(`/v1/admin/products/${productId}`, {
      auth: true,
    });
    return product;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
