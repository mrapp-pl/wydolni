import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { cadenceTrend, type CadenceTrendRun } from "./cadence-trend";

const TODAY = "2026-12-16";
function weekly(spm: readonly (number | null)[], over: Partial<CadenceTrendRun> = {}): CadenceTrendRun[] {
  return spm.flatMap((c, i) => (c === null ? [] : [{ date: addDays("2026-10-27", i * 7), durationS: 3000, cadenceSpm: c, unitCategory: "E", ...over }]));
}

describe("cadenceTrend", () => {
  it("weekly medians and the change between the first and last 3 weeks", () => {
    const t = cadenceTrend(weekly([164, 164, 165, 166, 167, 168, 168, 169]), TODAY);
    expect(t?.currentSpm).toBe(168);
    expect(t?.change).toBe(4);
    expect(t?.weeks[0]).toEqual({ weekStart: "2026-10-26", spm: 164, runs: 1 });
  });

  it("negative and zero change", () => {
    expect(cadenceTrend(weekly([170, 170, 170, 168, 167, 166, 166, 166]), TODAY)?.change).toBe(-4);
    expect(cadenceTrend(weekly([168, 168, 168, 168, 168, 168, 168, 168]), TODAY)?.change).toBe(0);
  });

  it("null with too few usable weeks; implausible, missing, short and hard runs are ignored", () => {
    expect(cadenceTrend(weekly([168, null, 168, null, 168, null, 168, 168]), TODAY)).toBeNull();
    const base = weekly([168, 168, 168, 168, 168, 168, 168, 168]);
    const noise: CadenceTrendRun[] = [
      { date: "2026-12-15", durationS: 3000, cadenceSpm: 85, unitCategory: "E" }, // one-foot count
      { date: "2026-12-15", durationS: 3000, cadenceSpm: null, unitCategory: "E" },
      { date: "2026-12-15", durationS: 600, cadenceSpm: 190, unitCategory: "E" },
      { date: "2026-12-15", durationS: 3000, cadenceSpm: 190, unitCategory: "T" },
    ];
    expect(cadenceTrend([...base, ...noise], TODAY)).toEqual(cadenceTrend(base, TODAY));
  });
});
