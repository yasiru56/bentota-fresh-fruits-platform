/**
 * Which dates and time slots a customer may book (plan v3 §12.6), in Sri
 * Lanka time. Pure: the current time is passed in, so the browser and the
 * server apply exactly the same rules.
 */
import type { HoursSettings } from "@/features/settings/schemas";
import { colomboParts } from "./hours";

const DAY_MS = 86_400_000;

export interface Slot {
  id: string;
  label: string;
  start: string;
  end: string;
  cutoffHours: number;
}

/** The moment a Sri Lanka date + "HH:MM" happens. */
export function colomboInstant(date: string, time: string): number {
  return Date.parse(`${date}T${time}:00+05:30`);
}

/** Dates (YYYY-MM-DD) from today up to `daysAhead` that fall on `days` and aren't closed. */
export function candidateDates(
  days: number[],
  closedDates: string[],
  daysAhead: number,
  now: Date,
): string[] {
  const out: string[] = [];
  for (let i = 0; i < daysAhead; i++) {
    const p = colomboParts(new Date(now.getTime() + i * DAY_MS));
    if (days.includes(p.day) && !closedDates.includes(p.date)) out.push(p.date);
  }
  return out;
}

/** A slot can be booked until `cutoffHours` before it starts. */
export function slotOpen(slot: Slot, date: string, now: Date): boolean {
  return colomboInstant(date, slot.start) - slot.cutoffHours * 3_600_000 > now.getTime();
}

export function deliveryOptions(
  zone: { days: number[]; slots: Slot[] },
  closedDates: string[],
  daysAhead: number,
  now: Date,
): { date: string; slots: Slot[] }[] {
  return candidateDates(zone.days, closedDates, daysAhead, now)
    .map((date) => ({ date, slots: zone.slots.filter((s) => slotOpen(s, date, now)) }))
    .filter((d) => d.slots.length > 0);
}

/** Pickup times every 30 minutes within opening hours, at least `leadMinutes` from now. */
export function pickupOptions(
  hours: HoursSettings,
  daysAhead: number,
  leadMinutes: number,
  now: Date,
): { date: string; times: string[] }[] {
  const closed = hours.closedDates.map((c) => c.date);
  const out: { date: string; times: string[] }[] = [];
  for (let i = 0; i < daysAhead; i++) {
    const p = colomboParts(new Date(now.getTime() + i * DAY_MS));
    const day = hours.weekly.find((d) => d.day === p.day);
    if (!day || day.closed || closed.includes(p.date)) continue;
    const times: string[] = [];
    const [oh, om] = day.open.split(":").map(Number);
    const [ch, cm] = day.close.split(":").map(Number);
    for (let m = oh * 60 + om; m <= ch * 60 + cm - 30; m += 30) {
      const t = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      if (colomboInstant(p.date, t) >= now.getTime() + leadMinutes * 60_000) times.push(t);
    }
    if (times.length) out.push({ date: p.date, times });
  }
  return out;
}

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** "2026-11-30" → "Mon 30 Nov" (the date itself, independent of the viewer's zone). */
export function formatDate(date: string): string {
  return dateFmt.format(new Date(`${date}T00:00:00Z`));
}
