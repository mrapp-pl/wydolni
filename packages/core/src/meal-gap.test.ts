import { describe, expect, it } from "vitest";
import { formatClockMinutes, formatDayLength } from "./daylight";
import { longestMealGap, MEAL_GAP_MIN_MEALS } from "./meal-gap";

// Warsaw is UTC+1 in December: 07:30 local = 06:30Z.
const at = (utc: string) => ({ eaten_at: utc });
const DAY = "2026-12-10";

describe("longestMealGap (#2213)", () => {
  it("three meals: the longest gap with its clock times", () => {
    const g = longestMealGap([at("2026-12-10T06:30:00Z"), at("2026-12-10T11:10:00Z"), at("2026-12-10T16:50:00Z")], DAY)!;
    expect(g).toEqual({ minutes: 340, fromMin: 12 * 60 + 10, toMin: 17 * 60 + 50 });
    expect(`${formatDayLength(g.minutes)} (${formatClockMinutes(g.fromMin)}–${formatClockMinutes(g.toMin)})`).toBe("5 h 40 min (12:10–17:50)");
  });

  it("untimed meals and meals from another day are ignored", () => {
    const meals = [at("2026-12-10T06:30:00Z"), { eaten_at: null }, at("2026-12-10T11:10:00Z"), at("2026-12-08T12:00:00Z"), at("2026-12-10T16:50:00Z")];
    expect(longestMealGap(meals, DAY)?.minutes).toBe(340);
  });

  it(`fewer than ${MEAL_GAP_MIN_MEALS} timed meals → null`, () => {
    expect(longestMealGap([at("2026-12-10T06:30:00Z"), at("2026-12-10T16:50:00Z"), { eaten_at: null }], DAY)).toBeNull();
    expect(longestMealGap([], DAY)).toBeNull();
  });

  it("a meal after midnight belongs to the day and the night before breakfast is not a gap", () => {
    // 08:00, 13:00, 00:30 next day (logged for the 10th)
    const g = longestMealGap([at("2026-12-10T07:00:00Z"), at("2026-12-10T12:00:00Z"), at("2026-12-10T23:30:00Z")], DAY)!;
    expect(g).toEqual({ minutes: 690, fromMin: 13 * 60, toMin: 24 * 60 + 30 });
    expect(formatClockMinutes(g.toMin)).toBe("0:30");
  });

  it("input order does not matter", () => {
    const g = longestMealGap([at("2026-12-10T16:50:00Z"), at("2026-12-10T06:30:00Z"), at("2026-12-10T11:10:00Z")], DAY);
    expect(g?.fromMin).toBe(12 * 60 + 10);
  });

  it("measures real time across the DST change (25.10: 02:00 → 3 h shown as wall-clock 4 h apart)", () => {
    // 00:30 CEST (22:30Z on 24.10), 02:30 CET (01:30Z) = 4 h real, 2 h on the wall clock; then 12:00 CET
    const g = longestMealGap([at("2026-10-24T22:30:00Z"), at("2026-10-25T01:30:00Z"), at("2026-10-25T11:00:00Z")], "2026-10-25")!;
    expect(g.minutes).toBe(570); // 01:30Z → 11:00Z
    const first = longestMealGap([at("2026-10-24T22:30:00Z"), at("2026-10-25T01:30:00Z"), at("2026-10-25T02:00:00Z")], "2026-10-25")!;
    expect(first.minutes).toBe(180); // real elapsed, not the 120 min the wall clock suggests
  });
});
