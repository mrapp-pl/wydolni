import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { cadenceTrend, type CadenceTrendRun } from "./cadence-trend";

const TODAY = "2026-12-16";
const weekly = (spm: readonly (number | null)[], over: Partial<CadenceTrendRun> = {}): CadenceTrendRun[] =>
  spm.flatMap((c, i) => (c === null ? [] : [{ date: addDays("2026-10-27", i * 7), durationS: 3000, cadenceSpm: c, unitCategory: "E", ...over }]));

describe("cadenceTrend (#2166)", () => {
  it("now and the change between the first and last 3 weeks, in whole steps", () => {
    expect(cadenceTrend(weekly([164, 164, 165, 166, 167, 168, 168, 169]), TODAY)).toEqual({ currentSpm: 168, change: 4, runs: 8 });
    expect(cadenceTrend(weekly([170, 170, 170, 168, 167, 166, 166, 166]), TODAY)?.change).toBe(-4);
    expect(cadenceTrend(weekly(Array(8).fill(168)), TODAY)?.change).toBe(0);
  });

  it("null with too few weeks; implausible, missing, short, hard and Strava runs are ignored", () => {
    expect(cadenceTrend(weekly([168, null, 168, null, 168, null, 168, 168]), TODAY)).toBeNull();
    const base = weekly(Array(8).fill(168));
    const run = { date: "2026-12-15", durationS: 3000, cadenceSpm: 190, unitCategory: "E" };
    const noise: CadenceTrendRun[] = [
      { ...run, cadenceSpm: 85 }, // one-foot count
      { ...run, cadenceSpm: null },
      { ...run, durationS: 600 },
      { ...run, unitCategory: "T" },
      { ...run, source: "strava" },
    ];
    expect(cadenceTrend([...base, ...noise], TODAY)).toEqual(cadenceTrend(base, TODAY));
  });
});
