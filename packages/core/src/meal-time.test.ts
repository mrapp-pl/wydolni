import { describe, expect, it } from "vitest";
import { warsawLocalDate, warsawLocalTime } from "./activity-model";
import { defaultMealTime, mealTimeField, mealTimeToIso, usualMealTime } from "./meal-time";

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

describe("usualMealTime (#2206)", () => {
  // December: Warsaw = UTC+1.
  const at = (day: string, hhmmUtc: string) => `${day}T${hhmmUtc}:00.000Z`;
  const b = (day: string, hhmmUtc: string, extra: { exact?: boolean; loggedDay?: string } = {}) => ({
    meal_type: "breakfast" as const,
    at: at(extra.loggedDay ?? day, hhmmUtc),
    day,
    exact: extra.exact ?? true,
  });

  it("median of the user's own times for the type, rounded to 5 minutes", () => {
    const samples = [b("2026-12-10", "06:12"), b("2026-12-11", "06:31"), b("2026-12-12", "07:04"), { meal_type: "dinner" as const, at: at("2026-12-12", "17:00"), day: "2026-12-12", exact: true }];
    expect(usualMealTime(samples, "breakfast", "2026-12-15")).toBe("07:30"); // 07:31 local → 07:30
    expect(usualMealTime([...samples, b("2026-12-13", "06:40")], "breakfast", "2026-12-15")).toBe("07:35"); // (07:31+07:40)/2 = 07:35:30 → 07:35
  });

  it("returns '' with fewer than 3 samples, for other types and outside the 30-day window", () => {
    expect(usualMealTime([b("2026-12-10", "06:00"), b("2026-12-11", "06:00")], "breakfast", "2026-12-15")).toBe("");
    expect(usualMealTime([b("2026-12-10", "06:00"), b("2026-12-11", "06:00"), b("2026-12-12", "06:00")], "lunch", "2026-12-15")).toBe("");
    expect(usualMealTime([b("2026-10-01", "06:00"), b("2026-10-02", "06:00"), b("2026-12-12", "06:00")], "breakfast", "2026-12-15")).toBe("");
    expect(usualMealTime([b("2026-12-16", "06:00"), b("2026-12-17", "06:00"), b("2026-12-12", "06:00")], "breakfast", "2026-12-15")).toBe("");
    expect(usualMealTime([b("2026-12-10", "06:00")], "breakfast", "not-a-day")).toBe("");
  });

  it("ignores the logging time of back-filled meals but keeps meals logged on their own day", () => {
    const backFilled = [1, 2, 3].map((n) => b(`2026-12-0${n}`, "21:00", { exact: false, loggedDay: `2026-12-0${n + 1}` }));
    expect(usualMealTime(backFilled, "breakfast", "2026-12-15")).toBe("");
    const loggedLive = [1, 2, 3].map((n) => b(`2026-12-0${n}`, "07:00", { exact: false }));
    expect(usualMealTime([...loggedLive, ...backFilled], "breakfast", "2026-12-15")).toBe("08:00");
  });

  it("wraps around midnight through the shared clock helper (never 24:00)", () => {
    const late = [b("2026-12-10", "22:57"), b("2026-12-11", "22:58"), b("2026-12-12", "22:59")].map((s) => ({ ...s, meal_type: "snack" as const }));
    expect(usualMealTime(late, "snack", "2026-12-15")).toBe("00:00");
  });
});
