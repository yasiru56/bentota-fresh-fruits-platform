/**
 * Checkout input (plan v3 §12.6). The same rules run in the browser and in
 * the placeOrder Server Action; the server also re-checks prices, stock,
 * dates and slots against live data.
 */
import { z } from "zod";
import { normalizeLkMobile } from "@/lib/phone";

const time = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Choose a time");

export const checkoutSchema = z
  .object({
    idempotencyKey: z.uuid(),
    lines: z
      .array(
        z.object({
          productId: z.uuid(),
          packId: z.uuid(),
          quantity: z.number().int().min(1).max(100),
        }),
      )
      .min(1, "Your cart is empty")
      .max(50),
    name: z.string().trim().min(2, "Enter your name").max(80),
    phone: z
      .string()
      .trim()
      .transform((v, ctx) => {
        const n = normalizeLkMobile(v);
        if (!n) {
          ctx.addIssue({ code: "custom", message: "Enter a mobile number like 077 123 4567" });
          return z.NEVER;
        }
        return n;
      }),
    email: z
      .string()
      .trim()
      .max(120)
      .refine(
        (v) => v === "" || z.email().safeParse(v).success,
        "Enter a valid email or leave it empty",
      ),
    method: z.enum(["delivery", "pickup"]),
    zoneId: z.string(),
    address: z.string().trim().max(300),
    landmark: z.string().trim().max(120),
    date: z.iso.date("Choose a date"),
    slotId: z.string(),
    pickupTime: z.string(),
    gift: z.boolean(),
    recipientName: z.string().trim().max(80),
    recipientPhone: z.string().trim().max(20),
    giftMessage: z.string().trim().max(200, "Up to 200 characters"),
    payment: z.enum(["cod", "pay-at-pickup", "bank-transfer"]),
    notes: z.string().trim().max(500),
    acceptTerms: z.literal(true, "Please accept the terms of sale"),
    /** The total the customer saw; the server refuses if prices changed. */
    expectedTotal: z.number().int().min(0),
  })
  .superRefine((v, ctx) => {
    if (v.method === "delivery") {
      if (!z.uuid().safeParse(v.zoneId).success) {
        ctx.addIssue({ code: "custom", path: ["zoneId"], message: "Choose your delivery area" });
      }
      if (v.address.length < 5) {
        ctx.addIssue({ code: "custom", path: ["address"], message: "Enter your delivery address" });
      }
      if (!z.uuid().safeParse(v.slotId).success) {
        ctx.addIssue({ code: "custom", path: ["slotId"], message: "Choose a time slot" });
      }
      if (v.payment === "pay-at-pickup") {
        ctx.addIssue({ code: "custom", path: ["payment"], message: "Choose how you'll pay" });
      }
    } else {
      if (!time.safeParse(v.pickupTime).success) {
        ctx.addIssue({ code: "custom", path: ["pickupTime"], message: "Choose a pickup time" });
      }
      if (v.payment === "cod") {
        ctx.addIssue({ code: "custom", path: ["payment"], message: "Choose how you'll pay" });
      }
    }
    if (v.gift && v.recipientName.length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["recipientName"],
        message: "Enter the recipient's name",
      });
    }
    if (v.gift && v.recipientPhone && !normalizeLkMobile(v.recipientPhone)) {
      ctx.addIssue({
        code: "custom",
        path: ["recipientPhone"],
        message: "Enter a mobile number like 077 123 4567",
      });
    }
  });

export type CheckoutInput = z.input<typeof checkoutSchema>;

export type PlaceOrderResult =
  | { ok: true; orderNo: string; token: string }
  | {
      ok: false;
      error: string;
      code?: "VALIDATION" | "RULE" | "PRICE_CHANGED" | "CONFLICT" | "UNKNOWN";
      fieldErrors?: Record<string, string>;
    };

export const PAYMENT_LABELS = {
  cod: "Cash on delivery",
  "pay-at-pickup": "Pay at pickup",
  "bank-transfer": "Bank transfer",
} as const;
