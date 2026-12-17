import { describe, expect, it } from "vitest";
import type { HoursSettings } from "@/features/settings/schemas";
import { colomboParts, hoursSummary, openState } from "@/lib/hours";
import { telLink, whatsappLink } from "@/lib/whatsapp";

const hours: HoursSettings = {
  weekly: [
    { day: 0, open: "09:00", close: "13:00", closed: false },
    { day: 1, open: "08:00", close: "20:00", closed: false },
    { day: 2, open: "08:00", close: "20:00", closed: false },
    { day: 3, open: "08:00", close: "20:00", closed: false },
    { day: 4, open: "08:00", close: "20:00", closed: false },
    { day: 5, open: "08:00", close: "20:00", closed: false },
    { day: 6, open: "08:00", close: "20:00", closed: true },
  ],
  closedDates: [{ date: "2026-12-01", note: "Poya" }],
};

// Sri Lanka is UTC+05:30. 2026-11-30 is a Monday.
const at = (iso: string) => new Date(iso);

describe("colomboParts", () => {
  it("uses Sri Lanka time, not UTC", () => {
    // 20:00 UTC on Sunday = 01:30 Monday in Colombo.
    expect(colomboParts(at("2026-11-29T20:00:00Z"))).toEqual({
      day: 1,
      time: "01:30",
      date: "2026-11-30",
    });
  });
});

describe("openState", () => {
  it("is open during opening hours", () => {
    expect(openState(hours, at("2026-11-30T06:30:00Z"))).toEqual({
      open: true,
      detail: "Closes 20:00",
    });
  });

  it("before opening says when it opens today", () => {
    expect(openState(hours, at("2026-11-30T01:00:00Z"))).toEqual({
      open: false,
      detail: "Opens today 08:00",
    });
  });

  it("after closing skips a closed date to the next open day", () => {
    // Monday 21:00 → Tuesday is Poya → opens Wednesday.
    expect(openState(hours, at("2026-11-30T15:30:00Z")).detail).toBe("Opens Wednesday 08:00");
  });

  it("on a closed date says why", () => {
    expect(openState(hours, at("2026-12-01T06:00:00Z")).detail).toBe(
      "Closed today (Poya). Opens tomorrow 08:00",
    );
  });
});

describe("hoursSummary", () => {
  it("groups days with the same hours", () => {
    expect(hoursSummary(hours)).toEqual([
      { days: "Mon–Fri", hours: "08:00–20:00" },
      { days: "Sat", hours: "Closed" },
      { days: "Sun", hours: "09:00–13:00" },
    ]);
  });
});

describe("contact links", () => {
  it("builds WhatsApp links only for valid numbers", () => {
    expect(whatsappLink("94771234567", "Hi there")).toBe(
      "https://wa.me/94771234567?text=Hi%20there",
    );
    expect(whatsappLink("")).toBeNull();
    expect(whatsappLink("0771234567")).toBeNull();
  });

  it("turns local phone numbers into tel: links", () => {
    expect(telLink("077 123 4567")).toBe("tel:+94771234567");
    expect(telLink("+94 77 123 4567")).toBe("tel:+94771234567");
  });
});
