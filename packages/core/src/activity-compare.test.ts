import { describe, expect, it } from "vitest";
import type { Split } from "./activity-analysis";
import { compareActivities, compareHeadline, compareSamples, sortBySimilarity, type CompareSide } from "./activity-compare";
import type { ActivitySample } from "./activity-model";

const split = (index: number, pace: number, hr: number | null, partial = false): Split => ({
  index,
  distanceM: partial ? 500 : 1000,
  durationS: partial ? pace / 2 : pace,
  paceSPerKm: pace,
  avgHr: hr,
  elevationDeltaM: null,
  partial,
});
const side = (id: string, splits: Split[]): CompareSide => ({ id, distanceM: null, durationS: null, avgHr: null, splits });

describe("compareActivities", () => {
  it("rejects the same activity twice", () => {
    expect(compareActivities(side("a", [split(1, 300, 150)]), side("a", [split(1, 300, 150)]))).toEqual({ ok: false, error: "same" });
  });
  it("needs splits on both sides", () => {
    expect(compareActivities(side("a", []), side("b", [split(1, 300, 150)]))).toEqual({ ok: false, error: "no-splits" });
  });
  it("compares only the common full km and ignores partial splits", () => {
    const r = compareActivities(
      side("a", [split(1, 300, 150), split(2, 310, 152), split(3, 305, 155), split(4, 100, 160, true)]),
      side("b", [split(1, 312, 154), split(2, 322, 158)]),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.comparison.commonKm).toBe(2);
    expect(r.comparison.rows).toHaveLength(2);
    expect(r.comparison.rows[0]!.paceDiffSPerKm).toBe(-12);
    expect(r.comparison.paceDiffSPerKm).toBe(-12);
    expect(r.comparison.hrDiff).toBe(-5);
  });
  it("handles missing heart rate", () => {
    const r = compareActivities(side("a", [split(1, 300, null)]), side("b", [split(1, 330, 150)]));
    expect(r.ok && r.comparison.hrDiff).toBeNull();
    expect(r.ok && r.comparison.paceDiffSPerKm).toBe(-30);
  });
  it("a run shorter than 1 km has nothing to compare", () => {
    expect(compareActivities(side("a", [split(1, 300, 150, true)]), side("b", [split(1, 300, 150)]))).toEqual({ ok: false, error: "no-splits" });
  });
});

describe("sortBySimilarity", () => {
  it("sorts by distance closeness, no distance last, excludes the reference", () => {
    const list = [
      { id: "x", distance_m: 21000 },
      { id: "r", distance_m: 10000 },
      { id: "y", distance_m: 9800 },
      { id: "z", distance_m: null },
      { id: "w", distance_m: 10500 },
    ];
    expect(sortBySimilarity({ id: "r", distance_m: 10000 }, list).map((c) => c.id)).toEqual(["y", "w", "x", "z"]);
  });
});

// 10 m/s-ish steady samples: `secPerKm` seconds per km for `km` km, one sample per 100 m.
const run = (secPerKm: number, km: number, hr: number | null): ActivitySample[] =>
  Array.from({ length: km * 10 + 1 }, (_, i) => ({ t: (i * secPerKm) / 10, dist: i * 100, ...(hr === null ? {} : { hr }) }));

describe("compareSamples", () => {
  it("compares two recorded runs through the core splits", () => {
    const r = compareSamples({ id: "a", samples: run(300, 3, 150) }, { id: "b", samples: run(330, 2, 160) });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.comparison.commonKm).toBe(2);
    expect(r.comparison.paceDiffSPerKm).toBe(-30);
    expect(r.comparison.hrDiff).toBe(-10);
  });
  it("reports the three error states", () => {
    const ok = { id: "b", samples: run(300, 2, null) };
    expect(compareSamples({ id: "b", samples: run(300, 2, null) }, ok)).toEqual({ ok: false, error: "same" });
    expect(compareSamples({ id: "a", samples: [] }, ok)).toEqual({ ok: false, error: "no-splits" });
    expect(compareSamples({ id: "a", samples: run(300, 0, null) }, ok)).toEqual({ ok: false, error: "no-splits" });
  });
});

describe("compareHeadline", () => {
  const base = { commonKm: 1, rows: [], paceA: 300, paceB: 300, paceDiffSPerKm: 0, hrA: null, hrB: null, hrDiff: null };
  it("describes pace and heart rate neutrally", () => {
    expect(compareHeadline({ ...base, paceDiffSPerKm: -12, hrDiff: 4 })).toEqual({ pace: { kind: "faster", seconds: 12 }, hr: { kind: "higher", bpm: 4 } });
    expect(compareHeadline({ ...base, paceDiffSPerKm: 7, hrDiff: -3 })).toEqual({ pace: { kind: "slower", seconds: 7 }, hr: { kind: "lower", bpm: 3 } });
  });
  it("same pace, same or missing heart rate", () => {
    expect(compareHeadline({ ...base, hrDiff: 0 })).toEqual({ pace: { kind: "same", seconds: 0 }, hr: { kind: "same", bpm: 0 } });
    expect(compareHeadline(base).hr).toBeNull();
  });
});
