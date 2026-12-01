import { describe, expect, it } from "vitest";
import { trackSplits } from "./track-splits";

describe("trackSplits", () => {
  it("scales pace to each track distance", () => {
    const rows = trackSplits(240)!;
    expect(rows.map((r) => r.distanceM)).toEqual([200, 400, 600, 800, 1000, 1200, 1600]);
    expect(rows.find((r) => r.distanceM === 400)!.seconds).toBeCloseTo(96, 9);
    expect(rows.find((r) => r.distanceM === 1000)!.seconds).toBe(240);
    expect(rows.find((r) => r.distanceM === 1600)!.seconds).toBeCloseTo(384, 9);
  });
  it("accepts the boundaries", () => {
    expect(trackSplits(90)).not.toBeNull();
    expect(trackSplits(900)).not.toBeNull();
  });
  it("rejects out-of-range and non-finite pace", () => {
    expect(trackSplits(89)).toBeNull();
    expect(trackSplits(901)).toBeNull();
    expect(trackSplits(NaN)).toBeNull();
    expect(trackSplits(Infinity)).toBeNull();
  });
});
