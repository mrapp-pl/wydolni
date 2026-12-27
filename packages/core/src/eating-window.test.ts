import { describe, expect, it } from "vitest";
import { formatClockMinutes } from "./daylight";
import { defaultMealTimeInput, eatingWindow, mealMinutesOnDay, mealTimeInputOf, mealTimeToIso, parseMealTime } from "./eating-window";

// Winter: Warsaw = UTC+1. Summer: UTC+2. DST ends on Sun 25.10.2026 at 01:00 UTC.
const at = (isoUtc: string) => ({ eaten_at: isoUtc });

describe("mealMinutesOnDay", () => {
  it("reads Warsaw time; a meal after midnight counts on the day it was logged for", () => {
    expect(mealMinutesOnDay("2026-12-07", "2026-12-07T06:40:00Z")).toBe(7 * 60 + 40);
    expect(mealMinutesOnDay("2026-12-07", "2026-12-07T23:30:00Z")).toBe(24 * 60 + 30); // 0:30 on 8.12 → 24:30 of 7.12
    expect(mealMinutesOnDay("2026-12-07", null)).toBeNull();
    expect(mealMinutesOnDay("2026-12-07", "nonsense")).toBeNull();
    expect(mealMinutesOnDay("2026-12-07", "2026-12-05T12:00:00Z")).toBeNull(); // a different day entirely
  });
});

describe("eatingWindow (#2145)", () => {
  const winterWeek = ["07", "08", "09", "10"].map((dd) => ({
    date: `2026-12-${dd}`,
    meals: [at(`2026-12-${dd}T06:40:00Z`), at(`2026-12-${dd}T11:00:00Z`), at(`2026-12-${dd}T19:50:00Z`)],
  }));

  it("averages first and last meal and formats as H:MM", () => {
    const w = eatingWindow(winterWeek, "2026-12-14")!;
    expect(w).toEqual({ firstAvgMin: 7 * 60 + 40, lastAvgMin: 20 * 60 + 50, days: 4, fromSaveTime: false });
    expect(formatClockMinutes(w.firstAvgMin)).toBe("7:40");
    expect(formatClockMinutes(w.lastAvgMin)).toBe("20:50");
  });

  it("thin data → null: fewer than 4 days with two timed meals; one-meal and untimed days do not count", () => {
    const thin = [
      ...winterWeek.slice(0, 3),
      { date: "2026-12-11", meals: [at("2026-12-11T07:00:00Z")] },
      { date: "2026-12-12", meals: [{ eaten_at: null }, { eaten_at: null }] },
    ];
    expect(eatingWindow(thin, "2026-12-14")).toBeNull();
    expect(eatingWindow([], "2026-12-14")).toBeNull();
  });

  it("today (open day) and later days are left out", () => {
    expect(eatingWindow(winterWeek, "2026-12-10")).toBeNull(); // only 7–9 are finished
  });

  it("meals after midnight move the last-meal average past 24:00 (shown as 0:xx)", () => {
    const late = winterWeek.map((d) => ({ ...d, meals: [...d.meals, at(`${d.date}T23:30:00Z`)] }));
    const w = eatingWindow(late, "2026-12-14")!;
    expect(w.lastAvgMin).toBe(24 * 60 + 30);
    expect(formatClockMinutes(w.lastAvgMin)).toBe("0:30");
  });

  it("DST change week: local clock times stay the same across the switch", () => {
    // 7:30 and 19:00 local every day, Thu 22.10 – Sun 25.10 (summer) and Mon 26.10 (winter).
    const days = [
      { date: "2026-10-22", meals: [at("2026-10-22T05:30:00Z"), at("2026-10-22T17:00:00Z")] },
      { date: "2026-10-23", meals: [at("2026-10-23T05:30:00Z"), at("2026-10-23T17:00:00Z")] },
      { date: "2026-10-25", meals: [at("2026-10-25T06:30:00Z"), at("2026-10-25T18:00:00Z")] }, // after the 01:00 UTC switch
      { date: "2026-10-26", meals: [at("2026-10-26T06:30:00Z"), at("2026-10-26T18:00:00Z")] },
    ];
    expect(eatingWindow(days, "2026-10-27")).toEqual({ firstAvgMin: 7 * 60 + 30, lastAvgMin: 19 * 60, days: 4, fromSaveTime: false });
  });

  it("rounds to 5 minutes", () => {
    const days = ["07", "08", "09", "10"].map((dd, i) => ({ date: `2026-12-${dd}`, meals: [at(`2026-12-${dd}T06:${String(40 + i).padStart(2, "0")}:00Z`), at(`2026-12-${dd}T19:50:00Z`)] }));
    expect(eatingWindow(days, "2026-12-14")?.firstAvgMin).toBe(7 * 60 + 40); // 7:41.5 → 7:40
  });
});

describe("save time when no eating time was set (review on #2162)", () => {
  it("uses created_at only when the meal was saved on its own day", () => {
    const saved = (date: string, utc: string) => ({ eaten_at: null, created_at: `${date}T${utc}:00Z` });
    const days = ["07", "08", "09", "10"].map((dd) => ({ date: `2026-12-${dd}`, meals: [saved(`2026-12-${dd}`, "06:40"), saved(`2026-12-${dd}`, "19:50")] }));
    expect(eatingWindow(days, "2026-12-14")).toEqual({ firstAvgMin: 7 * 60 + 40, lastAvgMin: 20 * 60 + 50, days: 4, fromSaveTime: true });
    // Back-filled the next day: no usable time → the day does not count.
    const late = days.map((d) => ({ ...d, meals: d.meals.map((m) => ({ ...m, created_at: "2026-12-13T09:00:00Z" })) }));
    expect(eatingWindow(late, "2026-12-14")).toBeNull();
  });
});

describe("meal time field (#2199)", () => {
  it("parses HH:MM at the form boundary; empty means no time", () => {
    expect(parseMealTime("")).toEqual({ ok: true, time: null });
    expect(parseMealTime("  ")).toEqual({ ok: true, time: null });
    expect(parseMealTime("7:05")).toEqual({ ok: true, time: "07:05" });
    expect(parseMealTime("23:59")).toEqual({ ok: true, time: "23:59" });
    for (const quick of ["7.30", "730", "0730"]) expect(parseMealTime(quick)).toEqual({ ok: true, time: "07:30" });
    for (const bad of ["24:00", "12:60", "2460", "12345", "abc", "12", "12:5", "-1:30"]) expect(parseMealTime(bad)).toEqual({ ok: false });
  });

  it("converts Warsaw clock time to ISO UTC, winter and summer", () => {
    expect(mealTimeToIso("2026-12-07", "07:30")).toBe("2026-12-07T06:30:00.000Z");
    expect(mealTimeToIso("2026-07-07", "07:30")).toBe("2026-07-07T05:30:00.000Z");
    expect(mealTimeToIso("2026-12-07", "")).toBeNull();
    expect(mealTimeToIso("2026-12-07", "25:00")).toBeNull();
  });

  it("is DST-safe on the change days and round-trips through mealTimeInputOf", () => {
    // 29.03.2026: 02:00 → 03:00 (UTC+1 → UTC+2); 25.10.2026: 03:00 → 02:00 (UTC+2 → UTC+1).
    expect(mealTimeToIso("2026-03-29", "01:30")).toBe("2026-03-29T00:30:00.000Z");
    expect(mealTimeToIso("2026-03-29", "08:00")).toBe("2026-03-29T06:00:00.000Z");
    expect(mealTimeToIso("2026-10-25", "08:00")).toBe("2026-10-25T07:00:00.000Z");
    expect(mealTimeToIso("2026-10-25", "01:30")).toBe("2026-10-24T23:30:00.000Z");
    for (const [day, time] of [["2026-03-29", "08:00"], ["2026-10-25", "08:00"], ["2026-12-07", "00:15"], ["2026-12-07", "23:59"]] as const) {
      expect(mealTimeInputOf(day, mealTimeToIso(day, time))).toBe(time);
    }
  });

  it("shows no time in the edit form for a missing time or one that falls on another day", () => {
    expect(mealTimeInputOf("2026-12-07", null)).toBe("");
    expect(mealTimeInputOf("2026-12-07", "garbage")).toBe("");
    expect(mealTimeInputOf("2026-12-07", "2026-12-07T23:30:00Z")).toBe(""); // 00:30 on 8.12
  });

  it("prefills the current Warsaw time for today only", () => {
    const now = new Date("2026-12-07T23:30:00Z"); // 00:30 on 8.12 in Warsaw
    expect(defaultMealTimeInput("2026-12-08", now)).toBe("00:30");
    expect(defaultMealTimeInput("2026-12-07", now)).toBe("");
    expect(defaultMealTimeInput("2026-12-06", now)).toBe("");
  });

  it("a saved time moves the eating window of a past day (no time keeps the old behaviour)", () => {
    const meal = (day: string, time: string | null) => ({ eaten_at: time === null ? null : mealTimeToIso(day, time), created_at: "2026-12-20T20:00:00Z" });
    const days = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"].map((date) => ({ date, meals: [meal(date, "07:30"), meal(date, "19:00")] }));
    const w = eatingWindow(days, "2026-12-10");
    expect(w).toMatchObject({ firstAvgMin: 7 * 60 + 30, lastAvgMin: 19 * 60, days: 4, fromSaveTime: false });
    const untimed = days.map((d) => ({ date: d.date, meals: d.meals.map(() => meal(d.date, null)) }));
    expect(eatingWindow(untimed, "2026-12-10")).toBeNull(); // saved on 20.12, so no usable time for 1–4.12
  });
});
