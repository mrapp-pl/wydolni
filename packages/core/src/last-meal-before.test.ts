import { describe, expect, it } from "vitest";
import { lastMealBefore, type TimedMealRow } from "./last-meal-before";

const m = (eatenAt: string | null, mealType: string, kcal: number | null = null): TimedMealRow => ({ eatenAt, mealType, kcal });

describe("lastMealBefore (#2207)", () => {
  const start = "2026-12-16T15:30:00Z"; // 16:30 in Warsaw

  it("latest timed meal before the start; items of that meal add up", () => {
    const out = lastMealBefore([m("2026-12-16T07:00:00Z", "breakfast", 400), m("2026-12-16T13:20:00Z", "lunch", 450), m("2026-12-16T13:20:00Z", "lunch", 200)], start);
    expect(out).toEqual({ minutesBefore: 130, mealType: "lunch", kcal: 650 });
  });

  it("no timed meal → null (created_at is never used)", () => {
    expect(lastMealBefore([m(null, "lunch", 600)], start)).toBeNull();
    expect(lastMealBefore([], start)).toBeNull();
  });

  it("a meal after the start is ignored; one at the start counts as 0 min", () => {
    expect(lastMealBefore([m("2026-12-16T15:31:00Z", "snack", 100), m("2026-12-16T12:30:00Z", "lunch", 500)], start)).toMatchObject({ mealType: "lunch", minutesBefore: 180 });
    expect(lastMealBefore([m(start, "pre_workout", 80)], start)).toMatchObject({ minutesBefore: 0 });
  });

  it("window edge: exactly 8 h counts, 8 h 1 min does not", () => {
    expect(lastMealBefore([m("2026-12-16T07:30:00Z", "breakfast")], start)).toMatchObject({ minutesBefore: 480, kcal: null });
    expect(lastMealBefore([m("2026-12-16T07:29:00Z", "breakfast")], start)).toBeNull();
    expect(lastMealBefore([m("2026-12-16T05:30:00Z", "breakfast")], start, { maxHours: 10 })).toMatchObject({ minutesBefore: 600 });
  });

  it("across midnight: dinner the evening before an early run", () => {
    // dinner 22:15 Warsaw (21:15Z on 15 Dec), run 06:00 Warsaw (05:00Z on 16 Dec)
    expect(lastMealBefore([m("2026-12-15T21:15:00Z", "dinner", 700)], "2026-12-16T05:00:00Z")).toEqual({ minutesBefore: 465, mealType: "dinner", kcal: 700 });
  });

  it("daylight-saving day: real minutes, not wall-clock difference", () => {
    // 25 Oct 2026: 02:30 CEST (00:30Z) breakfast, run 03:30 CET (02:30Z) — wall clocks differ by 1 h, real gap is 2 h
    expect(lastMealBefore([m("2026-10-25T00:30:00Z", "snack")], "2026-10-25T02:30:00Z")?.minutesBefore).toBe(120);
  });

  it("bad start or meal dates are ignored", () => {
    expect(lastMealBefore([m("2026-12-16T13:00:00Z", "lunch")], "nope")).toBeNull();
    expect(lastMealBefore([m("not a date", "lunch"), m("2026-12-16T13:00:00Z", "lunch", 500)], start)).toMatchObject({ kcal: 500 });
  });
});
