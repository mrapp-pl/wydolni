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
  it("steady pace at the same heart rate has no change to report", () => {
    const t = efficiencyTrend(weekly(Array(8).fill(360)), TODAY);
    expect(t).toMatchObject({ change: null, runs: 8 });
    expect(t?.weeks).toHaveLength(EF_TREND.weeks);
    expect(t?.weeks[0]).toEqual({ weekStart: "2026-10-26", ef: 1.19, runs: 1 });
  });

  it("faster at the same heart rate reads as higher, in whole percent", () => {
    // 6:00 → 5:40 /km: speed +5.9 %
    expect(efficiencyTrend(weekly([360, 360, 360, 350, 350, 340, 340, 340]), TODAY)).toMatchObject({ change: { kind: "higher", percent: 6 } });
    expect(efficiencyTrend(weekly([340, 340, 340, 350, 350, 360, 370, 370]), TODAY)?.change?.kind).toBe("lower");
  });

  it("reports the measured pace, heart rate and number of runs of the first and last 3 weeks", () => {
    const t = efficiencyTrend(weekly([360, 362, 364, 350, 350, 340, 342, 344]).map((r, i) => ({ ...r, avgHeartRateBpm: 142 - i })), TODAY);
    expect(t?.first).toEqual({ paceSecPerKm: 362, heartRateBpm: 141, runs: 3 });
    expect(t?.last).toEqual({ paceSecPerKm: 342, heartRateBpm: 136, runs: 3 });
  });

  it("the same pace at a lower heart rate counts too", () => {
    const runs = weekly(Array(8).fill(360)).map((r, i) => ({ ...r, avgHeartRateBpm: 150 - i }));
    expect(efficiencyTrend(runs, TODAY)?.change?.kind).toBe("higher");
  });

  it("faster at a higher heart rate, or slower at a lower one: only the measurements, no sentence", () => {
    const mixed = (pace: number, hr: number) =>
      efficiencyTrend(weekly([360, 360, 360, 360, 360, pace, pace, pace]).map((r, i) => ({ ...r, avgHeartRateBpm: i < 5 ? 140 : hr })), TODAY);
    expect(mixed(320, 144)).toMatchObject({ first: { paceSecPerKm: 360, heartRateBpm: 140 }, last: { paceSecPerKm: 320, heartRateBpm: 144 }, change: null });
    expect(mixed(400, 136)?.change).toBeNull();
  });

  it("uneven run counts: the change follows the shown medians, not the medians of the weeks", () => {
    // First weeks: one slow run, one slow run, five fast runs → median pace of the runs is the fast one.
    const run = (date: string, pace: number): EfficiencyTrendRun => ({ date, distanceM: 10000, durationS: pace * 10, avgHeartRateBpm: 140, unitCategory: "E" });
    const runs = [
      run("2026-10-27", 380),
      run("2026-11-03", 380),
      ...[9, 10, 11, 12, 13].map((d) => run(`2026-11-${String(d).padStart(2, "0")}`, 340)),
      run("2026-11-17", 360),
      run("2026-11-24", 360),
      ...["2026-12-01", "2026-12-08", "2026-12-15"].map((d) => run(d, 360)),
    ];
    const t = efficiencyTrend(runs, TODAY);
    expect(t).toMatchObject({ first: { paceSecPerKm: 340, runs: 7 }, last: { paceSecPerKm: 360, runs: 3 }, change: { kind: "lower", percent: -6 } });
  });

  it("random runs: the sentence never contradicts the shown pace and heart rate", () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const between = (a: number, b: number) => Math.round(a + random() * (b - a));
    let shown = 0;
    for (let n = 0; n < 2000; n++) {
      const runs = Array.from({ length: 8 }, (_, w) =>
        Array.from({ length: between(1, 6) }, () => ({
          date: addDays("2026-10-26", w * 7 + between(0, 2)),
          distanceM: 10000,
          durationS: between(300, 420) * 10,
          avgHeartRateBpm: between(125, 150),
          unitCategory: "E",
        })),
      ).flat();
      const t = efficiencyTrend(runs, TODAY)!;
      if (!t.change) continue;
      shown++;
      const { first, last, change } = t;
      const better = change.kind === "higher" ? [first, last] : [last, first];
      expect(better[1]!.paceSecPerKm).toBeLessThanOrEqual(better[0]!.paceSecPerKm);
      expect(better[1]!.heartRateBpm).toBeLessThanOrEqual(better[0]!.heartRateBpm);
      const exact = ((first.paceSecPerKm * first.heartRateBpm) / (last.paceSecPerKm * last.heartRateBpm) - 1) * 100;
      expect(Math.abs(change.percent - exact)).toBeLessThanOrEqual(0.5001);
      expect(Math.sign(change.percent)).toBe(change.kind === "higher" ? 1 : -1);
    }
    expect(shown).toBeGreaterThan(100);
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
    expect(efficiencyTrend([...dense, odd], TODAY)).toMatchObject({ change: null, runs: 51 });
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
