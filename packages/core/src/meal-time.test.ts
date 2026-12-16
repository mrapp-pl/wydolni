import { describe, expect, it } from "vitest";
import { warsawLocalDate, warsawLocalTime } from "./activity-model";
import { defaultMealTime, mealTimeField, mealTimeToIso } from "./meal-time";

describe("mealTimeToIso", () => {
  it("winter and summer offsets", () => {
    expect(mealTimeToIso("2026-12-16", "07:30")).toBe("2026-12-16T06:30:00.000Z");
    expect(mealTimeToIso("2026-07-01", "07:30")).toBe("2026-07-01T05:30:00.000Z");
  });

  it("DST change days round-trip to the same wall time and day", () => {
    for (const [day, time] of [["2026-03-29", "01:30"], ["2026-03-29", "03:30"], ["2026-03-29", "23:59"], ["2026-10-25", "01:30"], ["2026-10-25", "04:00"], ["2026-10-25", "00:00"]] as const) {
      const iso = mealTimeToIso(day, time) as string;
      expect(warsawLocalDate(iso)).toBe(day);
      expect(warsawLocalTime(iso)).toBe(time);
    }
  });

  it("a time skipped by the spring change lands one hour later", () => {
    expect(warsawLocalTime(mealTimeToIso("2026-03-29", "02:30") as string)).toBe("03:30");
  });

  it("empty → null, unreadable → undefined, loose formats accepted", () => {
    expect(mealTimeToIso("2026-12-16", "  ")).toBeNull();
    expect(mealTimeToIso("2026-12-16", "25:00")).toBeUndefined();
    expect(mealTimeToIso("2026-12-16", "abc")).toBeUndefined();
    expect(mealTimeToIso("bad-day", "07:30")).toBeUndefined();
    expect(mealTimeToIso("2026-12-16", "7:05")).toBe("2026-12-16T06:05:00.000Z");
  });
});

describe("mealTimeField / defaultMealTime", () => {
  it("shows the stored time only on its own day", () => {
    expect(mealTimeField("2026-12-16T06:30:00.000Z", "2026-12-16")).toBe("07:30");
    expect(mealTimeField("2026-12-15T23:30:00.000Z", "2026-12-16")).toBe("00:30");
    expect(mealTimeField("2026-12-15T12:00:00.000Z", "2026-12-16")).toBe("");
    expect(mealTimeField(null, "2026-12-16")).toBe("");
  });

  it("defaults to now for today, empty for other days", () => {
    const now = new Date("2026-12-16T11:05:00Z");
    expect(defaultMealTime("2026-12-16", now)).toBe("12:05");
    expect(defaultMealTime("2026-12-15", now)).toBe("");
  });
});
