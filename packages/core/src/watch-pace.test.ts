import { describe, expect, it } from "vitest";
import { watchOvershootPct, watchPace } from "./watch-pace";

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
