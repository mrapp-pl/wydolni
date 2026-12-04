import { describe, expect, it } from "vitest";
import { BEEP_LEVELS, beepLevelTable, beepSpeedKmh, beepTestResult } from "./beep-test";

describe("beepTestResult", () => {
  it("counts shuttles and distance across levels", () => {
    expect(beepTestResult(1, 1)).toMatchObject({ totalShuttles: 1, distanceM: 20, speedKmh: 8.5 });
    expect(beepTestResult(1, 7)).toMatchObject({ totalShuttles: 7, distanceM: 140 });
    expect(beepTestResult(2, 1)).toMatchObject({ totalShuttles: 8, speedKmh: 9 });
    expect(beepTestResult(7, 10)).toMatchObject({ totalShuttles: 61, distanceM: 1220, speedKmh: 11.5 });
  });
  it("level 21 ends at 247 shuttles (4940 m) at 18.5 km/h", () => {
    expect(beepTestResult(21, 16)).toMatchObject({ totalShuttles: 247, distanceM: 4940, speedKmh: 18.5 });
  });
  it("rejects invalid input", () => {
    const bad: [number, number][] = [[0, 1], [22, 1], [1, 0], [1, 8], [1.5, 1], [1, 1.5], [NaN, 1], [1, Infinity], [-1, 3]];
    for (const [l, s] of bad) expect(beepTestResult(l, s)).toBeNull();
  });
  it("pace matches speed", () => {
    expect(beepTestResult(1, 1)!.paceSPerKm).toBeCloseTo(423.53, 2);
  });
});

describe("beepLevelTable", () => {
  it("has 21 increasing rows and agrees with beepTestResult", () => {
    const table = beepLevelTable();
    expect(table).toHaveLength(BEEP_LEVELS);
    table.forEach((row, i) => {
      expect(row.level).toBe(i + 1);
      expect(row.speedKmh).toBe(beepSpeedKmh(row.level));
      const last = beepTestResult(row.level, row.shuttles)!;
      expect(row.cumulativeShuttles).toBe(last.totalShuttles);
      expect(row.cumulativeDistanceM).toBe(last.distanceM);
      if (i > 0) expect(row.cumulativeShuttles).toBeGreaterThan(table[i - 1]!.cumulativeShuttles);
    });
  });
  it("beepSpeedKmh rejects levels outside the protocol", () => {
    expect(beepSpeedKmh(0)).toBeNull();
    expect(beepSpeedKmh(22)).toBeNull();
    expect(beepSpeedKmh(2.5)).toBeNull();
  });
});
