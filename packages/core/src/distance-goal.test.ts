import { describe, expect, it } from "vitest";
import { distanceGoal } from "./distance-goal";

describe("distanceGoal", () => {
  it("1000 km goal, 250 done, 25 km a week", () => {
    const r = distanceGoal(1000, 250, 25)!;
    expect(r.remainingKm).toBe(750);
    expect(r.weeks).toBe(30);
    expect(r.percentDone).toBe(25);
  });
  it("rounds weeks up", () => {
    expect(distanceGoal(100, 0, 30)!.weeks).toBe(4);
  });
  it("goal already reached gives 0 weeks", () => {
    const r = distanceGoal(500, 500, 20)!;
    expect(r.weeks).toBe(0);
    expect(r.percentDone).toBe(100);
  });
  it("returns null out of range, when done exceeds the goal, or for non-finite input", () => {
    expect(distanceGoal(9, 0, 20)).toBeNull();
    expect(distanceGoal(100001, 0, 20)).toBeNull();
    expect(distanceGoal(500, -1, 20)).toBeNull();
    expect(distanceGoal(500, 501, 20)).toBeNull();
    expect(distanceGoal(500, 0, 0.5)).toBeNull();
    expect(distanceGoal(500, 0, 301)).toBeNull();
    expect(distanceGoal(Number.NaN, 0, 20)).toBeNull();
  });
});
