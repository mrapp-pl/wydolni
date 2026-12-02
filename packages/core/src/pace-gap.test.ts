import { describe, expect, it } from "vitest";
import { paceGap } from "./pace-gap";

describe("paceGap", () => {
  it("10 s at 5:00/km is about 33 m; 100 m takes 30 s", () => {
    const r = paceGap(300, 10)!;
    expect(r.gapMeters).toBe(33);
    expect(r.secondsPer100m).toBe(30);
  });

  it("no gap is 0 m", () => {
    expect(paceGap(300, 0)!.gapMeters).toBe(0);
  });

  it("a minute at 6:00/km is about 167 m", () => {
    expect(paceGap(360, 60)!.gapMeters).toBe(167);
  });

  it("rejects pace and gap outside the range and non-finite input", () => {
    expect(paceGap(119, 10)).toBeNull();
    expect(paceGap(1801, 10)).toBeNull();
    expect(paceGap(300, -1)).toBeNull();
    expect(paceGap(300, 3601)).toBeNull();
    expect(paceGap(NaN, 10)).toBeNull();
    expect(paceGap(300, Infinity)).toBeNull();
  });
});
