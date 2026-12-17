import { cacheTag } from "next/cache";
import {
  type PolicySlug,
  type Settings,
  hoursSchema,
  ordersSchema,
  paymentSchema,
  storeSchema,
} from "@/features/settings/schemas";
import { publicData } from "./api";

export const SETTINGS_TAG = "settings";
export const POLICIES_TAG = "policies";

/** Used when a settings row is missing or invalid, so the site never breaks. */
export const DEFAULT_SETTINGS: Settings = {
  store: {
    name: "Benthota Fresh Fruits",
    tagline: "Fresh local and imported fruit, delivered in and around Bentota, Sri Lanka.",
    phones: [],
    whatsapp: "",
    email: "",
    address: "",
    mapUrl: "",
    facebook: "",
    instagram: "",
    tiktok: "",
  },
  hours: {
    weekly: [0, 1, 2, 3, 4, 5, 6].map((day) => ({
      day,
      open: "08:00",
      close: "20:00",
      closed: false,
    })),
    closedDates: [],
  },
  payment: { cod: true, payAtPickup: true, bankTransfer: false, bankDetails: "" },
  orders: {
    lowStockLimit: 5,
    maxQtyPerLine: 10,
    bookingDaysAhead: 7,
    pickupEnabled: true,
    pickupLeadMinutes: 120,
    orderEmail: "",
  },
};

const parsers = {
  store: storeSchema,
  hours: hoursSchema,
  payment: paymentSchema,
  orders: ordersSchema,
} as const;

/** Turns raw rows into validated settings, falling back to defaults per key. */
export function parseSettings(rows: { key: string; value: unknown }[]): Settings {
  const out = structuredClone(DEFAULT_SETTINGS) as Settings;
  for (const row of rows) {
    if (!(row.key in parsers)) continue;
    const key = row.key as keyof Settings;
    const parsed = parsers[key].safeParse(row.value);
    if (parsed.success) (out as Record<keyof Settings, unknown>)[key] = parsed.data;
  }
  return out;
}

/** Public, cached store settings. Admin saves refresh them with updateTag(SETTINGS_TAG). */
export async function getSettings(): Promise<Settings> {
  "use cache";
  cacheTag(SETTINGS_TAG);
  const data = await publicData<{ settings: { key: string; value: unknown }[] }>("/v1/settings", {
    settings: [],
  });
  return parseSettings(data.settings);
}

export interface Policy {
  slug: PolicySlug;
  title: string;
  body: string;
  isTemplate: boolean;
  updatedAt: string;
}

export async function getPolicy(slug: PolicySlug): Promise<Policy | null> {
  "use cache";
  cacheTag(POLICIES_TAG);
  const data = await publicData<{
    policy: {
      slug: PolicySlug;
      title: string;
      body: string;
      is_template: boolean;
      updated_at: string;
    } | null;
  }>(`/v1/policies/${slug}`, { policy: null });
  if (!data.policy) return null;
  return {
    slug: data.policy.slug,
    title: data.policy.title,
    body: data.policy.body,
    isTemplate: data.policy.is_template,
    updatedAt: data.policy.updated_at,
  };
}

/** Settings for public pages (defaults when the API can't be reached). */
export async function loadSettings(): Promise<Settings> {
  return getSettings();
}
