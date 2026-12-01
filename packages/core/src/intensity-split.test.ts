import { describe, expect, it } from "vitest";
import { intensitySplit } from "./intensity-split";

describe("intensitySplit", () => {
  it("40 km a week, 20 % hard, 2 quality sessions", () => {
    const r = intensitySplit(40, 20, 2)!;
    expect(r.hardKm).toBe(8);
    expect(r.easyKm).toBe(32);
    expect(r.kmPerHardSession).toBe(4);
  });
  it("0 % hard means all easy", () => {
    const r = intensitySplit(25, 0, 1)!;
    expect(r.hardKm).toBe(0);
    expect(r.easyKm).toBe(25);
  });
  it("easy + hard always equals the weekly distance", () => {
    const r = intensitySplit(33.3, 17.5, 3)!;
    expect(r.easyKm + r.hardKm).toBeCloseTo(33.3, 10);
  });
  it("returns null out of range, for fractional sessions or non-finite input", () => {
    expect(intensitySplit(0.5, 20, 2)).toBeNull();
    expect(intensitySplit(301, 20, 2)).toBeNull();
    expect(intensitySplit(40, -1, 2)).toBeNull();
    expect(intensitySplit(40, 51, 2)).toBeNull();
    expect(intensitySplit(40, 20, 0)).toBeNull();
    expect(intensitySplit(40, 20, 6)).toBeNull();
    expect(intensitySplit(40, 20, 1.5)).toBeNull();
    expect(intensitySplit(Number.NaN, 20, 2)).toBeNull();
  });
});
