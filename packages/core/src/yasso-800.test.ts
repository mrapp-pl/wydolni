import { describe, expect, it } from "vitest";
import { yasso800 } from "./yasso-800";

describe("yasso800", () => {
  it("3:40 per 800 m reads as a 3:40:00 marathon", () => {
    const r = yasso800(220)!;
    expect(r.marathonSeconds).toBe(13200);
    // 13200 / 42.195 = 312.8 s/km
    expect(r.marathonPaceSPerKm).toBe(313);
    // 220 / 0.8 = 275 s/km = 4:35/km
    expect(r.repPaceSPerKm).toBe(275);
    expect(r.recoverySeconds).toBe(220);
  });

  it("works at both ends of the range", () => {
    expect(yasso800(150)!.marathonSeconds).toBe(9000);
    expect(yasso800(360)!.marathonSeconds).toBe(21600);
  });

  it("rounds a fractional rep time to the second first", () => {
    expect(yasso800(220.4)!.marathonSeconds).toBe(13200);
    expect(yasso800(220.6)!.marathonSeconds).toBe(13260);
  });

  it("rejects values outside the range and non-finite input", () => {
    expect(yasso800(149)).toBeNull();
    expect(yasso800(361)).toBeNull();
    expect(yasso800(NaN)).toBeNull();
    expect(yasso800(Infinity)).toBeNull();
  });
});
