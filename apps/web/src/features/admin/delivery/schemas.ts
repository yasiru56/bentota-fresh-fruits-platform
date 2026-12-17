import { z } from "zod";

/** Cache tag for delivery areas; admin saves refresh it. */
export const DELIVERY_TAG = "delivery";

const time = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Use HH:MM, e.g. 09:00");
const rupees = z.number().int("Whole rupees only").min(0, "Cannot be below 0").max(1_000_000);

export const slotSchema = z
  .object({
    id: z.uuid().optional(),
    label: z.string().trim().min(1, "Enter a label, e.g. 9:00 – 12:00").max(40),
    start: time,
    end: time,
    cutoffHours: z.number().int().min(0, "0 or more").max(72),
    active: z.boolean(),
  })
  .refine((s) => s.end > s.start, { message: "Must end after it starts", path: ["end"] });

export const zoneSchema = z.object({
  name: z.string().trim().min(2, "Enter the area name").max(60),
  fee: rupees,
  minOrder: rupees,
  freeOver: rupees.positive("Must be more than 0").nullable(),
  days: z.array(z.number().int().min(0).max(6)).min(1, "Pick at least one delivery day"),
  active: z.boolean(),
  slots: z.array(slotSchema).min(1, "Add at least one time slot").max(8),
});

export type ZoneInput = z.input<typeof zoneSchema>;
