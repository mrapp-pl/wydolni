import { describe, expect, it } from "vitest";
import { formatDuration } from "./time";
import { from1500ToMile, mileTo1500, FIFTEEN_HUNDRED_PER_MILE } from "./mile-1500";

describe("mile ↔ 1500 m", () => {
  it("ratio is 1500 / 1609.344", () => {
    expect(FIFTEEN_HUNDRED_PER_MILE).toBeCloseTo(0.93206, 5);
  });
  it("6:00 mile is a 5:35 1500 m at the same pace", () => {
    const r = mileTo1500(360)!;
    expect(r.seconds1500).toBeCloseTo(335.54, 1);
    expect(formatDuration(r.seconds1500)).toBe("5:36");
    expect(r.paceSecPerKm).toBeCloseTo(223.7, 1);
    expect(r.differenceSeconds).toBeCloseTo(24.46, 1);
  });
  it("conversion back and forth returns the same time", () => {
    const there = mileTo1500(300)!;
    const back = from1500ToMile(there.seconds1500)!;
    expect(back.mileSeconds).toBeCloseTo(300, 9);
  });
  it("5:00 1500 m is a 5:21.6 mile", () => {
    expect(from1500ToMile(300)!.mileSeconds).toBeCloseTo(321.87, 1);
  });
  it("returns null out of range or for non-finite input", () => {
    expect(mileTo1500(100)).toBeNull();
    expect(mileTo1500(2000)).toBeNull();
    expect(mileTo1500(Number.NaN)).toBeNull();
    expect(from1500ToMile(100)).toBeNull();
    expect(from1500ToMile(1700)).toBeNull();
    expect(from1500ToMile(Number.POSITIVE_INFINITY)).toBeNull();
  });
});
