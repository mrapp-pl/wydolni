import { describe, expect, it } from "vitest";
import { HYBRID_SEGMENTS, HYBRID_STATION_WEIGHTS, hybridSplits, type HybridStrategy } from "./hybrid-race";

const STRATEGIES: HybridStrategy[] = ["even", "positive", "negative"];

describe("hybridSplits", () => {
  it("has 8 segments and sums exactly to the target for many times and strategies", () => {
    for (const s of STRATEGIES) {
      for (let t = 1800; t <= 21600; t += 997) {
        const parts = hybridSplits(t, s)!;
        expect(parts).toHaveLength(HYBRID_SEGMENTS);
        expect(parts.reduce((a, p) => a + p.segmentSeconds, 0)).toBe(t);
        expect(parts[7]!.elapsedSeconds).toBe(t);
        for (const p of parts) expect(p.runSeconds + p.stationSeconds + p.transitionSeconds).toBe(p.segmentSeconds);
      }
    }
  });
  it("even strategy keeps runs equal to within one second", () => {
    const runs = hybridSplits(3600, "even")!.map((p) => p.runSeconds);
    expect(Math.max(...runs) - Math.min(...runs)).toBeLessThanOrEqual(1);
  });
  it("negative strategy makes the last run faster than the first; positive the reverse", () => {
    const neg = hybridSplits(3600, "negative")!;
    const pos = hybridSplits(3600, "positive")!;
    expect(neg[7]!.runSeconds).toBeLessThan(neg[0]!.runSeconds);
    expect(pos[7]!.runSeconds).toBeGreaterThan(pos[0]!.runSeconds);
  });
  it("elapsed time is increasing", () => {
    const parts = hybridSplits(4500, "positive")!;
    parts.forEach((p, i) => i > 0 && expect(p.elapsedSeconds).toBeGreaterThan(parts[i - 1]!.elapsedSeconds));
  });
  it("station weights are illustrative and sum to 100", () => {
    expect(HYBRID_STATION_WEIGHTS.reduce((a, b) => a + b, 0)).toBe(100);
  });
  it("rejects invalid input", () => {
    for (const t of [0, 1799, 21601, NaN, Infinity, -5, 3600.5]) expect(hybridSplits(t, "even")).toBeNull();
    expect(hybridSplits(3600, "bogus" as HybridStrategy)).toBeNull();
  });
});
