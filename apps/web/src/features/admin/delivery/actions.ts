"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { api } from "@/data/api";
import { type ActionResult, authorize, failed } from "@/data/auth";
import { fieldErrorsFrom } from "../products/schemas";
import { DELIVERY_TAG, type ZoneInput, zoneSchema } from "./schemas";

/** Admin only: create (zoneId = null) or update a delivery area and its slots. */
export async function saveZone(
  zoneId: string | null,
  input: ZoneInput,
): Promise<ActionResult<{ id: string }>> {
  const auth = await authorize("admin");
  if ("error" in auth) return auth.error;
  if (zoneId && !z.uuid().safeParse(zoneId).success) return { ok: false, error: "Unknown area." };

  const parsed = zoneSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }
  try {
    const res = await api<{ id: string; message: string }>(
      zoneId ? `/v1/admin/delivery-zones/${zoneId}` : "/v1/admin/delivery-zones",
      { method: zoneId ? "PUT" : "POST", body: parsed.data, auth: true },
    );
    updateTag(DELIVERY_TAG);
    return { ok: true, data: { id: res.id }, message: res.message };
  } catch (error) {
    return failed(error);
  }
}

export async function deleteZone(zoneId: string): Promise<ActionResult> {
  const auth = await authorize("admin");
  if ("error" in auth) return auth.error;
  if (!z.uuid().safeParse(zoneId).success) return { ok: false, error: "Unknown area." };
  try {
    const res = await api<{ message: string }>(`/v1/admin/delivery-zones/${zoneId}`, {
      method: "DELETE",
      auth: true,
    });
    updateTag(DELIVERY_TAG);
    return { ok: true, message: res.message };
  } catch (error) {
    return failed(error);
  }
}
