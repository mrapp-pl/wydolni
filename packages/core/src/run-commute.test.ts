import { describe, expect, it } from "vitest";
import { runCommute } from "./run-commute";

describe("runCommute", () => {
  it("5 km one way at 6:00/km, 2 days a week, 46 weeks", () => {
    const r = runCommute({ oneWayKm: 5, paceSPerKm: 360, daysPerWeek: 2, weeksPerYear: 46 })!;
    expect(r.oneWaySeconds).toBe(1800);
    expect(r.dailyKm).toBe(10);
    expect(r.dailySeconds).toBe(3600);
    expect(r.weeklyKm).toBe(20);
    expect(r.yearlyKm).toBe(920);
    expect(r.yearlySeconds).toBe(920 * 360);
  });
  it("returns null out of range or for fractional days/weeks", () => {
    const ok = { oneWayKm: 5, paceSPerKm: 360, daysPerWeek: 2, weeksPerYear: 46 };
    expect(runCommute({ ...ok, oneWayKm: 0.4 })).toBeNull();
    expect(runCommute({ ...ok, oneWayKm: 51 })).toBeNull();
    expect(runCommute({ ...ok, paceSPerKm: 100 })).toBeNull();
    expect(runCommute({ ...ok, daysPerWeek: 0 })).toBeNull();
    expect(runCommute({ ...ok, daysPerWeek: 8 })).toBeNull();
    expect(runCommute({ ...ok, daysPerWeek: 1.5 })).toBeNull();
    expect(runCommute({ ...ok, weeksPerYear: 53 })).toBeNull();
    expect(runCommute({ ...ok, weeksPerYear: Number.NaN })).toBeNull();
  });
});
