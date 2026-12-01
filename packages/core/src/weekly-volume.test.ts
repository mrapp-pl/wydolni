import { describe, expect, it } from "vitest";
import { weeklyVolume, WEEKS_PER_YEAR } from "./weekly-volume";

describe("weeklyVolume", () => {
  it("30 km a week at 6:00/km in 3 runs", () => {
    const r = weeklyVolume(30, 360, 3)!;
    expect(r.weeklySeconds).toBe(10800); // 3 h
    expect(r.kmPerRun).toBe(10);
    expect(r.secondsPerRun).toBe(3600);
    expect(r.yearlyKm).toBe(30 * WEEKS_PER_YEAR);
    expect(r.yearlySeconds).toBe(10800 * 52);
  });
  it("returns null out of range or for a fractional run count", () => {
    expect(weeklyVolume(0.5, 360, 3)).toBeNull();
    expect(weeklyVolume(301, 360, 3)).toBeNull();
    expect(weeklyVolume(30, 100, 3)).toBeNull();
    expect(weeklyVolume(30, 1300, 3)).toBeNull();
    expect(weeklyVolume(30, 360, 0)).toBeNull();
    expect(weeklyVolume(30, 360, 2.5)).toBeNull();
    expect(weeklyVolume(30, 360, 15)).toBeNull();
    expect(weeklyVolume(Number.NaN, 360, 3)).toBeNull();
  });
});
