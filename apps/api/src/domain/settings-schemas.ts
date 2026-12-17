/**
 * Store settings edited in Admin → Settings (plan v3 §12.9, owner decision 3.2).
 * One Zod schema per settings key, shared by the admin forms, the Server
 * Actions and the public site.
 */
import { z } from "zod";

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (v) => v === "" || /^https?:\/\/\S+$/.test(v),
    "Enter a full link starting with https://",
  );

/** Sri Lankan phone: 07X XXX XXXX, 0XX XXX XXXX or +94…; stored as entered (trimmed). */
const phone = z
  .string()
  .trim()
  .regex(/^(\+94|0)[0-9 ]{9,12}$/, "Use 07X XXX XXXX or +94 7X XXX XXXX");

export const storeSchema = z.object({
  name: z.string().trim().min(2, "Enter the shop name").max(80),
  tagline: z.string().trim().max(160),
  phones: z.array(phone).max(4),
  /** International format without +, e.g. 94771234567. */
  whatsapp: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^94[0-9]{9}$/.test(v),
      "Use 94 followed by 9 digits, e.g. 94771234567",
    ),
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email"),
  address: z.string().trim().max(300),
  mapUrl: optionalUrl,
  facebook: optionalUrl,
  instagram: optionalUrl,
  tiktok: optionalUrl,
});

const time = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Use HH:MM");

export const hoursSchema = z.object({
  weekly: z
    .array(
      z
        .object({
          day: z.number().int().min(0).max(6),
          open: time,
          close: time,
          closed: z.boolean(),
        })
        .refine((d) => d.closed || d.close > d.open, {
          message: "Closing time must be after opening time",
          path: ["close"],
        }),
    )
    .length(7),
  closedDates: z
    .array(
      z.object({
        date: z.iso.date("Pick a date"),
        note: z.string().trim().max(80),
      }),
    )
    .max(60),
});

export const paymentSchema = z
  .object({
    cod: z.boolean(),
    payAtPickup: z.boolean(),
    bankTransfer: z.boolean(),
    bankDetails: z.string().trim().max(600),
  })
  .refine((p) => p.cod || p.payAtPickup || p.bankTransfer, {
    message: "Turn on at least one payment option",
    path: ["cod"],
  })
  .refine((p) => !p.bankTransfer || p.bankDetails.length > 0, {
    message: "Add the bank details customers should pay to",
    path: ["bankDetails"],
  });

export const ordersSchema = z.object({
  lowStockLimit: z.number().int().min(1).max(100),
  maxQtyPerLine: z.number().int().min(1).max(100),
  bookingDaysAhead: z.number().int().min(1).max(60),
  pickupEnabled: z.boolean(),
  pickupLeadMinutes: z
    .number()
    .int()
    .min(0)
    .max(24 * 60),
  orderEmail: z
    .string()
    .trim()
    .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email"),
});

export type StoreSettings = z.infer<typeof storeSchema>;
export type HoursSettings = z.infer<typeof hoursSchema>;
export type PaymentSettings = z.infer<typeof paymentSchema>;
export type OrderSettings = z.infer<typeof ordersSchema>;

export interface Settings {
  store: StoreSettings;
  hours: HoursSettings;
  payment: PaymentSettings;
  orders: OrderSettings;
}

export const settingsSchemas = {
  store: storeSchema,
  hours: hoursSchema,
  payment: paymentSchema,
  orders: ordersSchema,
} as const;

export type SettingsKey = keyof typeof settingsSchemas;

export const POLICY_SLUGS = ["privacy", "terms", "delivery", "returns"] as const;
export type PolicySlug = (typeof POLICY_SLUGS)[number];

export const policySchema = z.object({
  title: z.string().trim().min(2, "Enter a title").max(80),
  body: z.string().trim().min(20, "Write at least a few sentences").max(20000),
});

export const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
