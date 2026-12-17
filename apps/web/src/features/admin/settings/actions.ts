"use server";

import { updateTag } from "next/cache";
import { api } from "@/data/api";
import { type ActionResult, authorize, failed } from "@/data/auth";
import { CATALOGUE_TAG } from "@/data/products";
import { POLICIES_TAG, SETTINGS_TAG } from "@/data/settings";
import {
  POLICY_SLUGS,
  type PolicySlug,
  type SettingsKey,
  policySchema,
  settingsSchemas,
} from "@/features/settings/schemas";
import { fieldErrorsFrom } from "../products/schemas";

/** Admin only: saves one settings section. */
export async function saveSettings(key: SettingsKey, value: unknown): Promise<ActionResult> {
  const auth = await authorize("admin");
  if ("error" in auth) return auth.error;
  if (!(key in settingsSchemas)) return { ok: false, error: "Unknown settings section." };

  const parsed = settingsSchemas[key].safeParse(value);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }
  try {
    const res = await api<{ message: string; catalogueChanged: boolean }>(
      `/v1/admin/settings/${key}`,
      { method: "PUT", body: parsed.data, auth: true },
    );
    // The low-stock limit may have changed availability on the shop.
    if (res.catalogueChanged) updateTag(CATALOGUE_TAG);
    updateTag(SETTINGS_TAG);
    return { ok: true, message: res.message };
  } catch (error) {
    return failed(error);
  }
}

export async function savePolicy(
  slug: PolicySlug,
  input: { title: string; body: string },
): Promise<ActionResult> {
  const auth = await authorize("admin");
  if ("error" in auth) return auth.error;
  if (!POLICY_SLUGS.includes(slug)) return { ok: false, error: "Unknown policy." };

  const parsed = policySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }
  try {
    const res = await api<{ message: string }>(`/v1/admin/policies/${slug}`, {
      method: "PUT",
      body: parsed.data,
      auth: true,
    });
    updateTag(POLICIES_TAG);
    return { ok: true, message: res.message };
  } catch (error) {
    return failed(error);
  }
}
