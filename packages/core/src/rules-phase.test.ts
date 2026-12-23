import { describe, expect, it } from "vitest";
import { type PlannedSession, type WeekPlan, maxIntensityShareFor, maxLongShareFor, sessionShareFor, validateWeek } from "./rules";

/** One run a day from a Monday, in an order that keeps hard days apart. */
const dated = (runs: Omit<PlannedSession, "date">[]): PlannedSession[] => runs.map((r, i) => ({ date: `2026-11-0${2 + i}`, ...r }));
const codes = (week: WeekPlan) => validateWeek(week).map((v) => v.code);

describe("limits by phase and running days", () => {
  it("22% of hard running passes only in the race-specific phase", () => {
    const easy = { distanceKm: 8.5 };
    const sessions = dated([easy, { distanceKm: 10, workKm: { Q: 5 }, quality: true }, easy, easy, easy, { distanceKm: 20, workKm: { THM: 9 }, long: true }]);
    expect(codes({ phase: "S", sessions })).not.toContain("INTENSITY_OVER_20");
    for (const phase of ["B", "B+", "T", "R", undefined] as const) expect(codes({ ...(phase ? { phase } : {}), sessions })).toContain("INTENSITY_OVER_20");
    expect(maxIntensityShareFor("S")).toBe(0.25);
    expect(maxIntensityShareFor("B+")).toBe(0.2);
  });

  it("the long run may be a larger part of a week with fewer runs", () => {
    expect([3, 4, 5, 6, 7].map(maxLongShareFor)).toEqual([0.45, 0.4, 0.36, 0.3, 0.3]);
    const week = (easy: number[]): WeekPlan => ({ sessions: dated([{ distanceKm: 14, long: true }, ...easy.map((distanceKm) => ({ distanceKm }))]) });
    expect(codes(week([8, 7, 7]))).not.toContain("LONG_TOO_LONG"); // 39% of 4 runs
    expect(codes(week([5, 5, 4, 4, 4]))).toContain("LONG_TOO_LONG"); // the same 39% of 6 runs
  });

  it("race-pace sessions grow only close to the race", () => {
    expect(sessionShareFor("T5K", "S")!).toBeGreaterThan(sessionShareFor("T5K", "B")!);
    expect(sessionShareFor("THM", "S")).toBe(sessionShareFor("THM", "B"));
    expect(sessionShareFor("E", "S")).toBeNull();
  });
});
