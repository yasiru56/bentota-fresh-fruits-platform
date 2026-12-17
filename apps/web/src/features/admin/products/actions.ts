"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { api } from "@/data/api";
import { type ActionResult, authorize, failed } from "@/data/auth";
import { CATALOGUE_TAG } from "@/data/products";
import {
  type ProductInput,
  categorySchema,
  fieldErrorsFrom,
  imageAltSchema,
  productSchema,
  slugify,
} from "./schemas";

const id = z.uuid();

/** Calls the API as the logged-in staff member; on success refreshes the shop's catalogue. */
async function call<T extends { message: string }>(
  path: string,
  init: Parameters<typeof api>[1],
): Promise<ActionResult<T>> {
  const auth = await authorize();
  if ("error" in auth) return auth.error;
  try {
    const res = await api<T>(path, { ...init, auth: true });
    updateTag(CATALOGUE_TAG);
    return { ok: true, data: res, message: res.message };
  } catch (error) {
    return failed(error);
  }
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

/** Create (productId = null) or update a product and its packs. */
export async function saveProduct(
  productId: string | null,
  input: ProductInput,
): Promise<ActionResult<{ id: string }>> {
  if (productId !== null && !id.safeParse(productId).success) {
    return { ok: false, error: "Unknown product." };
  }
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }
  const res = await call<{ id: string; message: string }>(
    productId ? `/v1/admin/products/${productId}` : "/v1/admin/products",
    { method: productId ? "PUT" : "POST", body: input },
  );
  return res.ok ? { ok: true, data: { id: res.data!.id }, message: res.message } : res;
}

export async function setArchived(productId: string, archived: boolean): Promise<ActionResult> {
  if (!id.safeParse(productId).success) return { ok: false, error: "Unknown product." };
  return strip(await call(`/v1/admin/products/${productId}/archive`, { body: { archived } }));
}

/** Permanently deletes an archived product, its packs, photo rows and photo files. */
export async function deleteProduct(productId: string): Promise<ActionResult> {
  if (!id.safeParse(productId).success) return { ok: false, error: "Unknown product." };
  return strip(await call(`/v1/admin/products/${productId}`, { method: "DELETE" }));
}

/** Copies a product and its packs (not photos) as a hidden draft. */
export async function duplicateProduct(productId: string): Promise<ActionResult<{ id: string }>> {
  if (!id.safeParse(productId).success) return { ok: false, error: "Unknown product." };
  const res = await call<{ id: string; message: string }>(
    `/v1/admin/products/${productId}/duplicate`,
    { method: "POST" },
  );
  return res.ok ? { ok: true, data: { id: res.data!.id }, message: res.message } : res;
}

/** Drops the API's answer body; forms only need ok + message. */
function strip(res: ActionResult<{ message: string }>): ActionResult {
  return res.ok ? { ok: true, message: res.message } : res;
}

// ---------------------------------------------------------------------------
// Quick availability changes from the product list
// ---------------------------------------------------------------------------

const availabilitySchema = z.enum(["in-stock", "low", "out"]);

export async function setPackAvailability(
  packId: string,
  availability: "in-stock" | "low" | "out",
): Promise<ActionResult> {
  if (!id.safeParse(packId).success || !availabilitySchema.safeParse(availability).success) {
    return { ok: false, error: "Invalid change." };
  }
  return strip(
    await call(`/v1/admin/packs/${packId}/availability`, {
      method: "PATCH",
      body: { availability },
    }),
  );
}

export async function setPackStock(packId: string, stockQty: number): Promise<ActionResult> {
  const qty = z.number().int().min(0).max(100_000).safeParse(stockQty);
  if (!id.safeParse(packId).success || !qty.success) {
    return { ok: false, error: "Enter a whole number, 0 or more." };
  }
  return strip(
    await call(`/v1/admin/packs/${packId}/stock`, {
      method: "PATCH",
      body: { stockQty: qty.data },
    }),
  );
}

// ---------------------------------------------------------------------------
// Photos (resized in the browser, then sent here as form data)
// ---------------------------------------------------------------------------

export async function uploadProductImage(productId: string, form: FormData): Promise<ActionResult> {
  const altOk = imageAltSchema.safeParse(form.get("alt"));
  const file = form.get("file");
  if (!id.safeParse(productId).success || !(file instanceof Blob)) {
    return { ok: false, error: "Invalid photo." };
  }
  if (!altOk.success) return { ok: false, error: altOk.error.issues[0].message };
  const body = new FormData();
  body.set("alt", altOk.data);
  body.set("file", file, file instanceof File ? file.name : "photo");
  return strip(
    await call(`/v1/admin/products/${productId}/images`, { form: body, timeoutMs: 30_000 }),
  );
}

export async function updateImageAlt(imageId: string, alt: string): Promise<ActionResult> {
  const altOk = imageAltSchema.safeParse(alt);
  if (!id.safeParse(imageId).success) return { ok: false, error: "Invalid photo." };
  if (!altOk.success) return { ok: false, error: altOk.error.issues[0].message };
  return strip(
    await call(`/v1/admin/images/${imageId}`, { method: "PATCH", body: { alt: altOk.data } }),
  );
}

/** Moves a photo one place left (-1) or right (+1). The first photo is the main one. */
export async function moveImage(imageId: string, direction: -1 | 1): Promise<ActionResult> {
  if (!id.safeParse(imageId).success) return { ok: false, error: "Invalid photo." };
  return strip(await call(`/v1/admin/images/${imageId}/move`, { body: { direction } }));
}

export async function deleteImage(imageId: string): Promise<ActionResult> {
  if (!id.safeParse(imageId).success) return { ok: false, error: "Invalid photo." };
  return strip(await call(`/v1/admin/images/${imageId}`, { method: "DELETE" }));
}

// ---------------------------------------------------------------------------
// Categories (fruit types)
// ---------------------------------------------------------------------------

export async function saveCategory(
  categoryId: string | null,
  input: { name: string; slug?: string },
): Promise<ActionResult> {
  const parsed = categorySchema.safeParse({
    name: input.name,
    slug: input.slug || slugify(input.name),
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }
  if (categoryId && !id.safeParse(categoryId).success) {
    return { ok: false, error: "Unknown fruit type." };
  }
  return strip(
    await call(categoryId ? `/v1/admin/categories/${categoryId}` : "/v1/admin/categories", {
      method: categoryId ? "PUT" : "POST",
      body: parsed.data,
    }),
  );
}

export async function deleteCategory(categoryId: string): Promise<ActionResult> {
  if (!id.safeParse(categoryId).success) return { ok: false, error: "Unknown fruit type." };
  return strip(await call(`/v1/admin/categories/${categoryId}`, { method: "DELETE" }));
}

export async function moveCategory(categoryId: string, direction: -1 | 1): Promise<ActionResult> {
  if (!id.safeParse(categoryId).success) return { ok: false, error: "Unknown fruit type." };
  return strip(await call(`/v1/admin/categories/${categoryId}/move`, { body: { direction } }));
}
