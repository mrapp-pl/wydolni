import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { EF_TREND, efficiencyTrend, isEasyForEfficiency, type EfficiencyTrendRun } from "./efficiency-factor";

const TODAY = "2026-12-16"; // Wednesday; the 8-week block starts on Monday 2026-10-26
/** One easy 10 km run per week, `weeksAgo` 7 … 0, at the given pace (s/km) and heart rate. */
function weekly(paces: readonly (number | null)[], hr = 140, over: Partial<EfficiencyTrendRun> = {}): EfficiencyTrendRun[] {
  return paces.flatMap((pace, i) =>
    pace === null ? [] : [{ date: addDays("2026-10-27", i * 7), distanceM: 10000, durationS: pace * 10, avgHeartRateBpm: hr, unitCategory: "E", ...over }],
  );
}

describe("isEasyForEfficiency", () => {
  it("uses the catalog category first, then a low RPE; unknown intensity is not easy", () => {
    expect(isEasyForEfficiency({ unitCategory: "E" })).toBe(true);
    expect(isEasyForEfficiency({ unitCategory: "T", rpe: 3 })).toBe(false);
    expect(isEasyForEfficiency({ rpe: 4 })).toBe(true);
    expect(isEasyForEfficiency({ rpe: 6 })).toBe(false);
    expect(isEasyForEfficiency({})).toBe(false);
  });
});

describe("efficiencyTrend", () => {
  it("steady pace at the same heart rate reads as similar", () => {
    const t = efficiencyTrend(weekly([360, 360, 360, 360, 360, 360, 360, 360]), TODAY);
    expect(t?.kind).toBe("similar");
    expect(t?.changePercent).toBe(0);
    expect(t?.weeks).toHaveLength(EF_TREND.weeks);
    expect(t?.weeks[0]).toEqual({ weekStart: "2026-10-26", ef: 1.19, runs: 1 });
  });

  it("faster at the same heart rate reads as higher, with the first-vs-last-3-weeks change", () => {
    // 6:00 → 5:40 /km: speed +5.9 %
    const t = efficiencyTrend(weekly([360, 360, 360, 350, 350, 340, 340, 340]), TODAY);
    expect(t?.kind).toBe("higher");
    expect(t?.changePercent).toBeCloseTo(5.9, 1);
  });

  it("slower at the same heart rate reads as lower", () => {
    expect(efficiencyTrend(weekly([340, 340, 340, 350, 350, 360, 370, 370]), TODAY)?.kind).toBe("lower");
  });

  it("null with fewer than the minimum weeks; gaps leave a null week", () => {
    expect(efficiencyTrend(weekly([360, null, 360, null, 360, null, 360, 360]), TODAY)).toBeNull();
    const t = efficiencyTrend(weekly([360, null, 360, 360, 360, 360, 360, 360]), TODAY);
    expect(t?.weeks[1]?.ef).toBeNull();
  });

  it("ignores runs without heart rate, short runs, hard runs and runs outside the block", () => {
    const base = weekly([360, 360, 360, 360, 360, 360, 360, 360]);
    const noise: EfficiencyTrendRun[] = [
      { date: "2026-12-14", distanceM: 10000, durationS: 2400, avgHeartRateBpm: 140, unitCategory: "T" },
      { date: "2026-12-14", distanceM: 3000, durationS: 900, avgHeartRateBpm: 120, unitCategory: "E" },
      { date: "2026-12-14", distanceM: 10000, durationS: 4000, avgHeartRateBpm: null, unitCategory: "E" },
      { date: "2026-10-20", distanceM: 10000, durationS: 3000, avgHeartRateBpm: 120, unitCategory: "E" },
      { date: "2026-12-17", distanceM: 10000, durationS: 3000, avgHeartRateBpm: 120, unitCategory: "E" },
    ];
    expect(efficiencyTrend([...base, ...noise], TODAY)).toEqual(efficiencyTrend(base, TODAY));
  });
});
