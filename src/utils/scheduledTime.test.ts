import { describe, expect, it } from "vitest";
import { getScheduledTimeParts, normalizeScheduledTime, parseScheduledTime, getScheduledEndTime, getScheduledDuration } from "./scheduledTime";

describe("scheduledTime utils", () => {
  it("normalizes HH:mm and HH:mm:ss values", () => {
    expect(normalizeScheduledTime("09:30")).toBe("09:30");
    expect(normalizeScheduledTime("9:30")).toBe("09:30");
    expect(normalizeScheduledTime("09:30:00")).toBe("09:30");
  });

  it("normalizes 12-hour and ISO datetime values", () => {
    expect(normalizeScheduledTime("9:30 AM")).toBe("09:30");
    expect(normalizeScheduledTime("2026-02-13T16:45:00.000Z")).toMatch(/^\d{2}:\d{2}$/);
  });

  it("extracts hour and minute parts", () => {
    expect(getScheduledTimeParts("18:05:00")).toEqual({
      hour: 18,
      minute: 5,
      normalized: "18:05",
    });
  });

  it("parses normalized values onto a base date", () => {
    const base = new Date("2000-01-01T00:00:00");
    const parsed = parseScheduledTime("18:05:00", base);
    expect(parsed).not.toBeNull();
    expect(parsed?.getHours()).toBe(18);
    expect(parsed?.getMinutes()).toBe(5);
  });

  it("returns null for invalid values", () => {
    expect(normalizeScheduledTime("not-a-time")).toBeNull();
    expect(parseScheduledTime("bad")).toBeNull();
    expect(getScheduledTimeParts("")).toBeNull();
  });
});

describe("quest start and end conversion", () => {
  it("preserves minute precision and legacy seconds", () => {
    expect(getScheduledEndTime("09:30:00", 45)).toBe("10:15");
    expect(getScheduledDuration("11:17", "12:02")).toBe(45);
  });
  it("supports overnight and full-day ranges", () => {
    expect(getScheduledEndTime("23:30", 45)).toBe("00:15");
    expect(getScheduledDuration("23:30", "00:15")).toBe(45);
    expect(getScheduledDuration("09:00", "09:00")).toBe(1440);
    expect(getScheduledEndTime("09:00", 1440)).toBe("09:00");
  });
  it("does not invent a range without both valid times", () => {
    expect(getScheduledEndTime(null, 30)).toBeNull();
    expect(getScheduledDuration(null, "10:00")).toBeNull();
    expect(getScheduledDuration("09:00", null)).toBeNull();
  });
});
