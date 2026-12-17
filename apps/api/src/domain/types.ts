/**
 * Domain types (plan v3 §16.1). Rows from Supabase are mapped into these
 * shapes in the data modules, so components never see raw table rows.
 */
export type ID = string;
/** Whole Sri Lankan rupees, always an integer. */
export type Rupees = number;
export type Origin = "imported" | "local";
export type Channel = "online" | "store" | "both";
export type Availability = "in-stock" | "low" | "out" | "coming-soon";

export interface Image {
  path: string;
  alt: string;
  sortOrder: number;
}

export interface Category {
  id: ID;
  slug: string;
  name: string;
  sortOrder: number;
}

/** What the customer actually buys (§12.1). */
export interface Pack {
  id: ID;
  productId: ID;
  label: string;
  weightGrams: number;
  weightIsApprox: boolean;
  /** null = "Coming soon". */
  price: Rupees | null;
  compareAtPrice?: Rupees;
  trackStock: boolean;
  stockQty?: number;
  availability: Availability;
  sortOrder: number;
}

export interface Product {
  id: ID;
  slug: string;
  name: string;
  category: Pick<Category, "id" | "slug" | "name">;
  origin: Origin;
  tags: string[];
  channel: Channel;
  /** Active packs, in display order. At least one. */
  packs: Pack[];
  images: Image[];
  description: string;
  originStory?: string;
  storageTips?: string;
  nutrition: string[];
  seasonMonths: number[];
  featured: boolean;
}
