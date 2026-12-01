import { describe, expect, it } from "vitest";
import { climbTime, MAX_VERTICAL_SPEED_M_PER_H, verticalSpeed } from "./calculators";

// Przegląd #1074: climbTime — granice, wartości nieskończone, spójność z verticalSpeed.
describe("climbTime (przegląd #1074)", () => {
  it("górna granica 3000 m/h jest włączona, tuż nad nią null", () => {
    expect(climbTime(300, MAX_VERTICAL_SPEED_M_PER_H)).toBe(360);
    expect(climbTime(300, MAX_VERTICAL_SPEED_M_PER_H + 0.001)).toBeNull();
  });
  it("Infinity i -Infinity w obu argumentach → null", () => {
    expect(climbTime(Infinity, 600)).toBeNull();
    expect(climbTime(-Infinity, 600)).toBeNull();
    expect(climbTime(600, Infinity)).toBeNull();
    expect(climbTime(600, -Infinity)).toBeNull();
    expect(climbTime(NaN, 600)).toBeNull();
  });
  it("ujemne tempo pionowe → null", () => {
    expect(climbTime(600, -600)).toBeNull();
  });
  it("bardzo małe dodatnie wartości dają skończony dodatni czas", () => {
    const t = climbTime(0.001, 0.001)!;
    expect(Number.isFinite(t)).toBe(true);
    expect(t).toBeCloseTo(3600, 6);
  });
  it("czas rośnie liniowo z przewyższeniem i maleje z tempem", () => {
    expect(climbTime(2000, 500)!).toBeCloseTo(2 * climbTime(1000, 500)!, 9);
    expect(climbTime(1000, 1000)!).toBeLessThan(climbTime(1000, 500)!);
  });
  it("round-trip z verticalSpeed na całym zakresie", () => {
    for (const mph of [1, 50, 400, 1200, 3000]) {
      const t = climbTime(750, mph)!;
      expect(verticalSpeed(750, t)!.metersPerHour).toBeCloseTo(mph, 6);
    }
  });
});
