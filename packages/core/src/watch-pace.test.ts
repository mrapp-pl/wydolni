import { describe, expect, it } from "vitest";
import { WATCH_TABLE_OVERSHOOT_PCT, watchDistanceTable, watchOvershootPct, watchPace } from "./watch-pace";
import { formatPace } from "./time";

describe("watchOvershootPct", () => {
  it("computes % over the official distance", () => {
    expect(watchOvershootPct(42.195, 42.195)).toBe(0);
    expect(watchOvershootPct(10, 10.2)).toBeCloseTo(2, 9);
  });
  it("rejects shorter watch distance, >5% and bad input", () => {
    expect(watchOvershootPct(10, 9.9)).toBeNull();
    expect(watchOvershootPct(10, 10.6)).toBeNull();
    expect(watchOvershootPct(0, 10)).toBeNull();
    expect(watchOvershootPct(10, NaN)).toBeNull();
  });
});

describe("watchPace", () => {
  it("zero overshoot: watch pace equals the official pace", () => {
    const r = watchPace(10, 3000, 0)!;
    expect(r.watchPaceSPerKm).toBe(300);
    expect(r.officialPaceSPerKm).toBe(300);
    expect(r.watchDistanceKm).toBe(10);
  });
  it("overshoot makes the watch pace faster; time over watch distance equals the goal", () => {
    const r = watchPace(42.195, 14400, 1)!;
    expect(r.watchPaceSPerKm).toBeLessThan(r.officialPaceSPerKm);
    expect(r.watchPaceSPerKm * r.watchDistanceKm).toBeCloseTo(14400, -1);
    expect(r.watchDistanceKm).toBe(42.62);
    expect(r.overshootPct).toBe(1);
  });
  it("round trip with watchOvershootPct", () => {
    const pct = watchOvershootPct(21.0975, 21.3)!;
    const r = watchPace(21.0975, 6000, pct)!;
    expect(r.watchDistanceKm).toBe(21.3);
  });
  it("rejects out-of-range input", () => {
    expect(watchPace(10, 0, 1)).toBeNull();
    expect(watchPace(10, 3000, -0.1)).toBeNull();
    expect(watchPace(10, 3000, 5.1)).toBeNull();
    expect(watchPace(2000, 3000, 1)).toBeNull();
    expect(watchPace(10, NaN, 1)).toBeNull();
  });
});

describe("watchDistanceTable", () => {
  const rows = watchDistanceTable();
  const at = (km: number) => rows.find((r) => r.officialKm === km)!;

  it("has a row per official distance and a column per overshoot", () => {
    expect(rows.map((r) => r.officialKm)).toEqual([5, 10, 21.0975, 42.195]);
    for (const r of rows) expect(r.watchKm).toHaveLength(WATCH_TABLE_OVERSHOOT_PCT.length);
  });

  it("matches hand values: marathon +0.5/1/2% = 42.41/42.62/43.04 km, 10 km = 10.05/10.1/10.2", () => {
    expect(at(42.195).watchKm).toEqual([42.41, 42.62, 43.04]);
    expect(at(10).watchKm).toEqual([10.05, 10.1, 10.2]);
    expect(at(21.0975).watchKm).toEqual([21.2, 21.31, 21.52]);
  });

  it("is never below the official distance and grows with overshoot", () => {
    for (const r of rows) {
      expect(Number.isFinite(r.watchKm[0]!)).toBe(true);
      for (let i = 0; i < r.watchKm.length; i++) expect(r.watchKm[i]!).toBeGreaterThan(r.officialKm);
      expect(r.watchKm).toEqual([...r.watchKm].sort((a, b) => a - b));
    }
  });
});

describe("marathon guide example: official 42.195 km, watch showed 42.6 km, goal 4:00:00", () => {
  it("overshoot is about 1% and the watch pace is 5:38 against the official 5:41", () => {
    const pct = watchOvershootPct(42.195, 42.6)!;
    expect(pct).toBeCloseTo(0.96, 2);
    const r = watchPace(42.195, 4 * 3600, pct)!;
    expect(formatPace(r.officialPaceSPerKm)).toBe("5:41");
    expect(formatPace(r.watchPaceSPerKm)).toBe("5:38");
  });
});
