import { describe, expect, it } from "vitest";
import { type ShoeCompareRun, compareShoes } from "./shoe-compare";

// 8 km in 48 min = 6:00/km
const run = (shoeId: string | null | undefined, over: Partial<ShoeCompareRun> = {}): ShoeCompareRun => ({ shoeId, sport: "run", distanceKm: 8, durationS: 2880, avgHr: 150, ...over });
const many = (id: string, n: number, over: Partial<ShoeCompareRun> = {}) => Array.from({ length: n }, () => run(id, over));

describe("compareShoes", () => {
  it("gives median pace, median HR and efficiency for a pair with enough runs", () => {
    const [row] = compareShoes(many("a", 5));
    expect(row).toEqual({ shoeId: "a", runs: 5, distanceKm: 40, medianPaceSPerKm: 360, medianHr: 150, efficiency: 1.11, enough: true });
  });

  it("uses the median, so one odd run does not move the pace", () => {
    const runs = [...many("a", 4), run("a", { durationS: 5000 })]; // one very slow run
    expect(compareShoes(runs)[0]?.medianPaceSPerKm).toBe(360);
  });

  it("says not enough data under 5 comparable runs (no numbers)", () => {
    expect(compareShoes(many("a", 4))[0]).toMatchObject({ runs: 4, enough: false, medianPaceSPerKm: null, medianHr: null, efficiency: null });
  });

  it("keeps pace but drops HR and efficiency without enough runs with a heart rate", () => {
    const runs = [...many("a", 3, { avgHr: null }), ...many("a", 2)];
    expect(compareShoes(runs)[0]).toMatchObject({ enough: true, medianPaceSPerKm: 360, medianHr: null, efficiency: null });
  });

  it("ignores runs without a pair, other sports, Strava, too short/long and very short in time", () => {
    const noise = [
      run(null),
      run(undefined),
      run("a", { sport: "bike" }),
      run("a", { sport: "trail_run" }),
      run("a", { source: "strava" }),
      run("a", { distanceKm: 3.9, durationS: 1400 }),
      run("a", { distanceKm: 16.1, durationS: 5600 }),
      run("a", { distanceKm: 5, durationS: 600 }),
      run("a", { distanceKm: Number.NaN }),
    ];
    expect(compareShoes([...many("a", 5), ...noise])).toHaveLength(1);
    expect(compareShoes([...many("a", 5), ...noise])[0]?.runs).toBe(5);
    expect(compareShoes(noise)).toEqual([]);
  });

  it("ignores impossible heart rates", () => {
    const runs = [...many("a", 5, { avgHr: 20 })];
    expect(compareShoes(runs)[0]).toMatchObject({ medianHr: null, efficiency: null });
  });

  it("compares pairs, most runs first, ties by id", () => {
    const rows = compareShoes([...many("b", 5), ...many("a", 5, { durationS: 2640 }), ...many("c", 7)]);
    expect(rows.map((r) => r.shoeId)).toEqual(["c", "a", "b"]);
    expect(rows[1]?.medianPaceSPerKm).toBe(330);
  });
});
