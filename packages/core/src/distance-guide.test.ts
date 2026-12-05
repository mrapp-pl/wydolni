import { describe, expect, it } from "vitest";
import { KM_PER_MILE } from "./calculators";
import { guideDistanceRows, MARATHON_METRES, TRACK_LAP_M } from "./distance-guide";
import { DISTANCE_KM } from "./paces";
import { PACE_TABLE_DISTANCES } from "./pace-table";

describe("guideDistanceRows", () => {
  const rows = guideDistanceRows();
  const row = (id: string) => rows.find((r) => r.id === id)!;

  it("takes the standard distances from the shared constants", () => {
    expect(row("5k").km).toBe(DISTANCE_KM["5k"]);
    expect(row("10k").km).toBe(DISTANCE_KM["10k"]);
    expect(row("hm").km).toBe(DISTANCE_KM.hm);
    expect(row("marathon").km).toBe(DISTANCE_KM.marathon);
    expect(row("mile").km).toBe(KM_PER_MILE);
  });

  it("is sorted from the shortest to the longest distance", () => {
    const kms = rows.map((r) => r.km);
    expect(kms).toEqual([...kms].sort((a, b) => a - b));
  });

  it("computes miles and laps of a 400 m track", () => {
    expect(row("mile").miles).toBeCloseTo(1, 10);
    expect(row("10mi").miles).toBeCloseTo(10, 10);
    expect(row("5k").laps).toBe(12.5);
    expect(row("10k").laps).toBe(25);
    expect(row("marathon").laps).toBeCloseTo(105.4875, 6);
    expect(TRACK_LAP_M).toBe(400);
  });

  it("knows the marathon in whole metres", () => {
    expect(MARATHON_METRES).toBe(42195);
  });

  it("points every row at an existing pace-table page with the same length", () => {
    for (const r of rows) {
      const page = PACE_TABLE_DISTANCES.find((d) => d.slug === r.paceTableSlug);
      expect(page, r.id).toBeDefined();
      expect(page!.distanceKm).toBeCloseTo(r.km, 6);
    }
  });
});
