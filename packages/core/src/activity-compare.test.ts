import { describe, expect, it } from "vitest";
import type { Split } from "./activity-analysis";
import { compareActivities, sortBySimilarity, type CompareSide } from "./activity-compare";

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
