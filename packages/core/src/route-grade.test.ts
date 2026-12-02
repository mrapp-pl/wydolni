import { describe, expect, it } from "vitest";
import { routeGrade } from "./route-grade";

describe("routeGrade", () => {
  it("100 m of climb over 2 km is 5 %", () => {
    const r = routeGrade(2, 100)!;
    expect(r.gradePct).toBe(5);
    expect(r.climbPerKm).toBe(50);
    expect(r.angleDeg).toBe(2.9);
    expect(r.steep).toBe(false);
  });

  it("flat route is 0 %", () => {
    const r = routeGrade(10, 0)!;
    expect(r.gradePct).toBe(0);
    expect(r.angleDeg).toBe(0);
  });

  it("marks grades above 15 % as steep", () => {
    expect(routeGrade(1, 150)!.steep).toBe(false);
    expect(routeGrade(1, 160)!.steep).toBe(true);
  });

  it("rejects values outside the range, non-finite numbers and impossible slopes", () => {
    expect(routeGrade(0, 10)).toBeNull();
    expect(routeGrade(0.01, 0)).toBeNull();
    expect(routeGrade(1001, 10)).toBeNull();
    expect(routeGrade(5, -1)).toBeNull();
    expect(routeGrade(5, 20001)).toBeNull();
    expect(routeGrade(NaN, 10)).toBeNull();
    expect(routeGrade(5, Infinity)).toBeNull();
    expect(routeGrade(0.5, 500)).toBeNull();
  });
});
