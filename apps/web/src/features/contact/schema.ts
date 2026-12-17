import { z } from "zod";
import { normalizeLkMobile } from "@/lib/phone";

/**
 * Contact and gift-basket request forms (plan v3 §12.7–12.8). Both save to
 * Admin → Messages. `website` is a hidden honeypot; `startedAt` lets the
 * server reject forms filled in faster than a person could.
 */
export const TOPICS = {
  general: "General question",
  order: "About an order",
  wholesale: "Wholesale / bulk order",
  "gift-basket": "Gift basket",
  feedback: "Feedback",
} as const;

const contactBase = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  phone: z.string().trim().max(20),
  email: z
    .string()
    .trim()
    .max(120)
    .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email"),
  website: z.string().max(0, "Leave this empty"),
  startedAt: z.number().int(),
});

function contactRule(v: { phone: string; email: string }, ctx: z.RefinementCtx) {
  if (!v.phone && !v.email) {
    ctx.addIssue({
      code: "custom",
      path: ["phone"],
      message: "Give a phone number or an email so we can reply",
    });
  } else if (v.phone && !normalizeLkMobile(v.phone)) {
    ctx.addIssue({
      code: "custom",
      path: ["phone"],
      message: "Enter a mobile number like 077 123 4567",
    });
  }
}

export const contactSchema = contactBase
  .extend({
    topic: z.enum(["general", "order", "wholesale", "gift-basket", "feedback"]),
    message: z.string().trim().min(10, "Write at least a few words (10+ characters)").max(1000),
    consent: z.literal(true, "Please agree so we can reply to you"),
  })
  .superRefine(contactRule);

export const basketRequestSchema = contactBase
  .extend({
    occasion: z.string().trim().max(40),
    budget: z.string().trim().max(40),
    date: z.string().trim().max(10),
    area: z.string().trim().max(60),
    recipientName: z.string().trim().max(80),
    message: z.string().trim().min(10, "Tell us a little about the basket you'd like").max(1000),
    consent: z.literal(true, "Please agree so we can reply to you"),
  })
  .superRefine(contactRule);

export type ContactInput = z.input<typeof contactSchema>;
export type BasketRequestInput = z.input<typeof basketRequestSchema>;

export type SendResult =
  { ok: true; refNo: string } | { ok: false; error: string; fieldErrors?: Record<string, string> };
