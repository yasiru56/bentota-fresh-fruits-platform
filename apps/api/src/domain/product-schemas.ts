/**
 * Product form rules (plan v3 §12.1, §12.9). They mirror the database
 * constraints, so a form that passes here saves cleanly.
 */
import { z } from "zod";

export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

const rupees = z.number().int("Whole rupees only").positive("Must be more than 0").max(10_000_000);

export const packSchema = z
  .object({
    id: z.uuid().optional(),
    label: z.string().trim().min(1, "Enter a pack name, e.g. 1 kg").max(40),
    weightGrams: z
      .number()
      .int("Whole grams only")
      .positive("Enter the weight in grams")
      .max(100_000),
    weightIsApprox: z.boolean(),
    price: rupees.nullable(),
    compareAtPrice: rupees.nullable(),
    trackStock: z.boolean(),
    stockQty: z.number().int().min(0, "Cannot be below 0").max(100_000).nullable(),
    availability: z.enum(["in-stock", "low", "out", "coming-soon"]),
    active: z.boolean(),
  })
  .superRefine((p, ctx) => {
    if (p.compareAtPrice !== null) {
      if (p.price === null) {
        ctx.addIssue({ code: "custom", path: ["compareAtPrice"], message: "Set a price first" });
      } else if (p.compareAtPrice <= p.price) {
        ctx.addIssue({
          code: "custom",
          path: ["compareAtPrice"],
          message: "The old price must be higher than the price",
        });
      }
    }
    if (p.trackStock && p.stockQty === null) {
      ctx.addIssue({ code: "custom", path: ["stockQty"], message: "Enter how many are in stock" });
    }
  })
  .transform((p) => ({
    ...p,
    stockQty: p.trackStock ? p.stockQty : null,
    // No price = coming soon (database rule). With a price, "coming soon" isn't allowed.
    availability:
      p.price === null
        ? ("coming-soon" as const)
        : p.availability === "coming-soon"
          ? ("in-stock" as const)
          : p.availability,
  }));

export const productSchema = z.object({
  name: z.string().trim().min(2, "Enter the product name").max(80),
  slug: z
    .string()
    .trim()
    .min(2, "Enter a web address name")
    .max(60)
    .regex(SLUG_RE, "Use lowercase letters, numbers and dashes, e.g. red-apple"),
  categoryId: z.uuid("Choose a fruit type"),
  origin: z.enum(["imported", "local"]),
  channel: z.enum(["online", "store", "both"]),
  tags: z.array(z.string().trim().min(1).max(40)).max(20),
  description: z.string().trim().max(2000),
  originStory: z.string().trim().max(2000),
  storageTips: z.string().trim().max(1000),
  nutrition: z.array(z.string().trim().min(1).max(120)).max(12),
  seasonMonths: z.array(z.number().int().min(1).max(12)).max(12),
  featured: z.boolean(),
  active: z.boolean(),
  packs: z.array(packSchema).min(1, "Add at least one pack").max(10, "Up to 10 packs"),
});

export type ProductInput = z.input<typeof productSchema>;
export type ProductData = z.output<typeof productSchema>;
export type PackInput = z.input<typeof packSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(60),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(SLUG_RE, "Use lowercase letters, numbers and dashes"),
});

export const imageAltSchema = z.string().trim().min(3, "Describe the photo (alt text)").max(200);

/** Flattens Zod issues into { "packs.0.price": "message" } for the form. */
export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    out[key] ??= issue.message;
  }
  return out;
}
