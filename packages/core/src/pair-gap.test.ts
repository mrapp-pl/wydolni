import { describe, expect, it } from "vitest";
import { pairGap } from "./pair-gap";

describe("pairGap", () => {
  it("golden: 10 km, 5:00 vs 6:00 per km", () => {
    const r = pairGap(10, 300, 360)!;
    expect(r.finishGapSeconds).toBe(600);
    expect(r.distanceGapMeters).toBe(1667); // 10 000 m * (1 - 300/360)
    expect(r.verdict).toBe("different");
  });

  it("equal paces give no gap", () => {
    const r = pairGap(21.0975, 330, 330)!;
    expect(r).toMatchObject({ finishGapSeconds: 0, distanceGapMeters: 0, verdict: "same" });
  });

  it("swapped inputs give the same result", () => {
    expect(pairGap(5, 400, 310)).toEqual(pairGap(5, 310, 400));
  });

  it("handles a very large distance without overflow", () => {
    const r = pairGap(1000, 300, 600)!;
    expect(r.finishGapSeconds).toBe(300_000);
    expect(r.distanceGapMeters).toBe(500_000);
  });

  it("the head start really evens the finish (property)", () => {
    for (const [d, a, b] of [[10, 281, 355], [42.195, 250, 420], [3, 600, 601]] as const) {
      const r = pairGap(d, a, b)!;
      const slowerTotal = ((d * 1000 - r.distanceGapMeters) / 1000) * r.slowPace;
      expect(Math.abs(slowerTotal - d * r.fastPace)).toBeLessThan(r.slowPace / 1000 + 1);
    }
  });

  it("rejects invalid input", () => {
    expect(pairGap(0, 300, 360)).toBeNull();
    expect(pairGap(10, 0, 360)).toBeNull();
    expect(pairGap(10, NaN, 360)).toBeNull();
    expect(pairGap(10, 300, Infinity)).toBeNull();
    expect(pairGap(10, 300, 5000)).toBeNull();
    expect(pairGap(5000, 300, 360)).toBeNull();
  });

  it("never yields a 60-second pace artifact: paces are whole seconds", () => {
    expect(pairGap(10, 299.6, 360)!.fastPace).toBe(300);
  });
});
