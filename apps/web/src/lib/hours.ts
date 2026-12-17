/**
 * Opening hours in Sri Lanka time (plan v3 §12.8). Pure: pass the current
 * time in, so the "Open now" badge is computed in the browser and tests can
 * fix the clock.
 */
import type { HoursSettings } from "@/features/settings/schemas";

const TZ = "Asia/Colombo";

/** Day of week (0 = Sunday), "HH:MM" and "YYYY-MM-DD" in Sri Lanka for a moment. */
export function colomboParts(now: Date): { day: number; time: string; date: string } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return {
    day: days.indexOf(get("weekday")),
    time: `${get("hour")}:${get("minute")}`,
    date: `${get("year")}-${get("month")}-${get("day")}`,
  };
}

export interface OpenState {
  open: boolean;
  /** e.g. "Closes 20:00" or "Opens Monday 08:00" or "Closed today (Poya)". */
  detail: string;
}

const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function openState(hours: HoursSettings, now: Date): OpenState {
  const { day, time, date } = colomboParts(now);
  const closedToday = hours.closedDates.find((c) => c.date === date);
  const today = hours.weekly.find((d) => d.day === day);

  if (!closedToday && today && !today.closed && time >= today.open && time < today.close) {
    return { open: true, detail: `Closes ${today.close}` };
  }
  if (!closedToday && today && !today.closed && time < today.open) {
    return { open: false, detail: `Opens today ${today.open}` };
  }

  // Find the next opening in the coming week (closed dates beyond today are
  // checked by date).
  for (let i = 1; i <= 7; i++) {
    const next = new Date(now.getTime() + i * 86_400_000);
    const p = colomboParts(next);
    const d = hours.weekly.find((w) => w.day === p.day);
    if (!d || d.closed || hours.closedDates.some((c) => c.date === p.date)) continue;
    const when = i === 1 ? "tomorrow" : DAY[p.day];
    return {
      open: false,
      detail: `${closedToday ? `Closed today${closedToday.note ? ` (${closedToday.note})` : ""}. ` : ""}Opens ${when} ${d.open}`,
    };
  }
  return { open: false, detail: "Closed" };
}

/** Groups days with the same hours: "Mon–Fri 08:00–20:00". */
export function hoursSummary(hours: HoursSettings): { days: string; hours: string }[] {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const short = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const rows: { from: number; to: number; text: string }[] = [];
  for (const day of order) {
    const d = hours.weekly.find((w) => w.day === day);
    const text = !d || d.closed ? "Closed" : `${d.open}–${d.close}`;
    const last = rows.at(-1);
    if (last && last.text === text) last.to = day;
    else rows.push({ from: day, to: day, text });
  }
  return rows.map((r) => ({
    days: r.from === r.to ? short[r.from] : `${short[r.from]}–${short[r.to]}`,
    hours: r.text,
  }));
}
