import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { EF_TREND, easyRunOf, efficiencyTrend, type EfficiencyTrendRun } from "./efficiency-factor";

const TODAY = "2026-12-16"; // Wednesday; the 8-week block starts on Monday 2026-10-26
/** One easy 10 km run per week, oldest first, at the given pace (s/km) and heart rate. */
function weekly(paces: readonly (number | null)[], hr = 140, over: Partial<EfficiencyTrendRun> = {}): EfficiencyTrendRun[] {
  return paces.flatMap((pace, i) =>
    pace === null ? [] : [{ date: addDays("2026-10-27", i * 7), distanceM: 10000, durationS: pace * 10, avgHeartRateBpm: hr, unitCategory: "E", ...over }],
  );
}

describe("easyRunOf", () => {
  it("the first known signal decides: workout type, rating, heart rate; nothing known = null", () => {
    expect(easyRunOf({ unitCategory: "E", rpe: 8 })).toBe(true);
    expect(easyRunOf({ unitCategory: "T", rpe: 3 })).toBe(false);
    expect(easyRunOf({ rpe: 4, avgHeartRateBpm: 180 }, 150)).toBe(true);
    expect(easyRunOf({ rpe: 5, avgHeartRateBpm: 130 }, 150)).toBe(false);
    expect(easyRunOf({ avgHeartRateBpm: 150 }, 150)).toBe(true);
    expect(easyRunOf({ avgHeartRateBpm: 151 }, 150)).toBe(false);
    expect(easyRunOf({ avgHeartRateBpm: 130 })).toBeNull();
    expect(easyRunOf({}, 150)).toBeNull();
  });
});

describe("efficiencyTrend (#2147)", () => {
  it("steady pace at the same heart rate reads as similar", () => {
    const t = efficiencyTrend(weekly(Array(8).fill(360)), TODAY);
    expect(t).toMatchObject({ kind: "similar", changePercent: 0, runs: 8 });
    expect(t?.weeks).toHaveLength(EF_TREND.weeks);
    expect(t?.weeks[0]).toEqual({ weekStart: "2026-10-26", ef: 1.19, runs: 1 });
  });

  it("faster at the same heart rate reads as higher, in whole percent", () => {
    // 6:00 → 5:40 /km: speed +5.9 %
    expect(efficiencyTrend(weekly([360, 360, 360, 350, 350, 340, 340, 340]), TODAY)).toMatchObject({ kind: "higher", changePercent: 6 });
    expect(efficiencyTrend(weekly([340, 340, 340, 350, 350, 360, 370, 370]), TODAY)?.kind).toBe("lower");
  });

  it("reports the measured pace, heart rate and number of runs of the first and last 3 weeks", () => {
    const t = efficiencyTrend(weekly([360, 362, 364, 350, 350, 340, 342, 344]).map((r, i) => ({ ...r, avgHeartRateBpm: 142 - i })), TODAY);
    expect(t?.first).toEqual({ paceSecPerKm: 362, heartRateBpm: 141, runs: 3 });
    expect(t?.last).toEqual({ paceSecPerKm: 342, heartRateBpm: 136, runs: 3 });
  });

  it("the same pace at a lower heart rate counts too", () => {
    const runs = weekly(Array(8).fill(360)).map((r, i) => ({ ...r, avgHeartRateBpm: 150 - i }));
    expect(efficiencyTrend(runs, TODAY)?.kind).toBe("higher");
  });

  it("null with fewer than 6 usable weeks; a gap leaves a null week", () => {
    expect(efficiencyTrend(weekly([360, null, 360, null, 360, null, 360, 360]), TODAY)).toBeNull();
    expect(efficiencyTrend(weekly([360, null, 360, 360, 360, 360, 360, 360]), TODAY)?.weeks[1]?.ef).toBeNull();
    expect(efficiencyTrend([], TODAY)).toBeNull();
  });

  it("imported runs without a type or rating count by heart rate, only when the zones are known", () => {
    const imported = weekly(Array(8).fill(360), 140, { unitCategory: null });
    expect(efficiencyTrend(imported, TODAY)).toBeNull();
    expect(efficiencyTrend(imported, TODAY, 145)?.runs).toBe(8);
    expect(efficiencyTrend(imported, TODAY, 135)).toBeNull();
  });

  it("dense data: the weekly median is not moved by one odd run", () => {
    const dense = Array.from({ length: 50 }, (_, i) => ({ date: addDays("2026-10-26", i), distanceM: 10000, durationS: 3600, avgHeartRateBpm: 140, unitCategory: "E" }));
    const odd = { ...dense[45]!, durationS: 6000 };
    expect(efficiencyTrend([...dense, odd], TODAY)).toMatchObject({ kind: "similar", changePercent: 0, runs: 51 });
  });

  it("ignores runs without heart rate, short, hard, treadmill, trail, Strava and out-of-block runs", () => {
    const base = weekly(Array(8).fill(360));
    const fast = { date: "2026-12-14", distanceM: 10000, durationS: 2400, avgHeartRateBpm: 120, unitCategory: "E" };
    const noise: EfficiencyTrendRun[] = [
      { ...fast, unitCategory: "T" },
      { ...fast, distanceM: 3000, durationS: 900 },
      { ...fast, avgHeartRateBpm: null },
      { ...fast, sport: "treadmill" },
      { ...fast, sport: "trail_run" },
      { ...fast, source: "strava" },
      { ...fast, date: "2026-10-20" },
      { ...fast, date: "2026-12-17" },
    ];
    expect(efficiencyTrend([...base, ...noise], TODAY)).toEqual(efficiencyTrend(base, TODAY));
  });
});
