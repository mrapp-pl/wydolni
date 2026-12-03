import { describe, expect, it } from "vitest";
import { kmToSwimPace, multisportTimes, swimPacePer100m, swimSpeedKmh, swimToKmPace, TRIATHLON_PRESETS } from "./multisport-pace";

describe("swim conversions", () => {
  it("2:00/100 m is 3 km/h and 33:20 per km", () => {
    expect(swimSpeedKmh(120)).toBeCloseTo(3, 9);
    expect(swimToKmPace(120)).toBeCloseTo(1200, 9);
  });

  it("round trip stays within 1 s for the whole range", () => {
    for (let s = 40; s <= 400; s += 1) {
      const back = swimPacePer100m(swimSpeedKmh(s)!)!;
      expect(Math.abs(back - s)).toBeLessThan(1);
      expect(Math.abs(kmToSwimPace(swimToKmPace(s)!)! - s)).toBeLessThan(1);
    }
  });

  it("returns null for zero, negative and non-finite input", () => {
    for (const v of [0, -5, NaN, Infinity]) {
      expect(swimSpeedKmh(v)).toBeNull();
      expect(swimPacePer100m(v)).toBeNull();
      expect(swimToKmPace(v)).toBeNull();
      expect(kmToSwimPace(v)).toBeNull();
    }
  });
});

describe("multisportTimes", () => {
  const input = { swimSPer100m: 120, bikeKmh: 30, runSPerKm: 360 };

  it("olympic distance: 1500 m, 40 km, 10 km", () => {
    const r = multisportTimes(input, "olympic")!;
    expect(r.swimS).toBe(1800);
    expect(r.bikeS).toBe(4800);
    expect(r.runS).toBe(3600);
    expect(r.totalS).toBe(10200);
  });

  it("total equals the sum of the legs for every preset", () => {
    for (const p of TRIATHLON_PRESETS) {
      const r = multisportTimes(input, p.id)!;
      expect(r.totalS).toBe(r.swimS + r.bikeS + r.runS);
      expect(Number.isInteger(r.totalS)).toBe(true);
    }
  });

  it("returns null outside the ranges", () => {
    expect(multisportTimes({ ...input, swimSPer100m: 10 }, "sprint")).toBeNull();
    expect(multisportTimes({ ...input, bikeKmh: 0 }, "sprint")).toBeNull();
    expect(multisportTimes({ ...input, runSPerKm: NaN }, "sprint")).toBeNull();
  });
});
