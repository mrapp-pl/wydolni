import { describe, expect, it } from "vitest";
import { paceFade } from "./pace-fade";

describe("paceFade", () => {
  it("no fade is an even pace", () => {
    const r = paceFade(300, 10, 0)!;
    expect(r.totalSeconds).toBe(3000);
    expect(r.averagePaceSPerKm).toBe(300);
    expect(r.lostSeconds).toBe(0);
  });

  it("10 km at 5:00/km slowing 10 s/km per 5 km: kilometres add 0..18 s", () => {
    // step 2 s per km: paces 300, 302, ..., 318 -> sum 3090
    const r = paceFade(300, 10, 10)!;
    expect(r.totalSeconds).toBe(3090);
    expect(r.averagePaceSPerKm).toBe(309);
    expect(r.lastKmPaceSPerKm).toBe(318);
    expect(r.lostSeconds).toBe(90);
  });

  it("a partial last kilometre counts by its length", () => {
    // 2.5 km, step 5 s: 300*1 + 305*1 + 310*0.5 = 760
    expect(paceFade(300, 2.5, 25)!.totalSeconds).toBe(760);
  });

  it("rejects values outside the range and non-finite input", () => {
    expect(paceFade(100, 10, 5)).toBeNull();
    expect(paceFade(300, 0.5, 5)).toBeNull();
    expect(paceFade(300, 101, 5)).toBeNull();
    expect(paceFade(300, 10, -1)).toBeNull();
    expect(paceFade(300, 10, 31)).toBeNull();
    expect(paceFade(NaN, 10, 5)).toBeNull();
    expect(paceFade(300, Infinity, 5)).toBeNull();
  });
});
