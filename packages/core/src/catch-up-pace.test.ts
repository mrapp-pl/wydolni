import { describe, expect, it } from "vitest";
import { catchUpPace, CATCH_UP_REALISTIC_SPEEDUP } from "./catch-up-pace";

const H = 3600;

describe("catchUpPace", () => {
  it("on plan: required pace equals planned pace, gap 0", () => {
    const r = catchUpPace(2 * H, 21.0975, H, 21.0975 / 2)!;
    expect(r.status).toBe("ok");
    expect(r.requiredPaceSecPerKm).toBeCloseTo(r.plannedPaceSecPerKm, 9);
    expect(r.gapSecPerKm!).toBeCloseTo(0, 9);
    expect(r.realistic).toBe(true);
  });

  it("slow start: 10 km goal 50:00, 5 km in 26:00 → 24:00 over 5 km = 4:48/km, 12 s/km faster than plan", () => {
    const r = catchUpPace(3000, 10, 1560, 5)!;
    expect(r.requiredPaceSecPerKm).toBe(288);
    expect(r.plannedPaceSecPerKm).toBe(300);
    expect(r.gapSecPerKm).toBe(-12);
    expect(r.remainingKm).toBe(5);
    expect(r.remainingSeconds).toBe(1440);
    expect(r.realistic).toBe(true); // 4% faster
  });

  it("flags an unrealistic speed-up above the named limit", () => {
    const r = catchUpPace(3000, 10, 1800, 5)!; // needs 4:00/km vs 5:00 plan = 20% faster
    expect(r.realistic).toBe(false);
    expect(CATCH_UP_REALISTIC_SPEEDUP).toBe(0.05);
  });

  it("exactly at the limit still counts as realistic", () => {
    const r = catchUpPace(1000, 10, 500, 5)!; // plan 100 s/km, need 100 → fine; shift: elapsed 525 → 95 s/km = exactly 5%
    expect(r.realistic).toBe(true);
    const edge = catchUpPace(1000, 10, 525, 5)!;
    expect(edge.requiredPaceSecPerKm).toBe(95);
    expect(edge.realistic).toBe(true);
    expect(catchUpPace(1000, 10, 526, 5)!.realistic).toBe(false);
  });

  it("ahead of plan gives a positive gap (may slow down)", () => {
    const r = catchUpPace(3000, 10, 1400, 5)!;
    expect(r.gapSecPerKm!).toBeGreaterThan(0);
    expect(r.realistic).toBe(true);
  });

  it("already past the goal time", () => {
    const r = catchUpPace(3000, 10, 3000, 5)!;
    expect(r.status).toBe("pastGoal");
    expect(r.requiredPaceSecPerKm).toBeNull();
    expect(r.remainingSeconds).toBe(0);
    expect(catchUpPace(3000, 10, 4000, 5)!.status).toBe("pastGoal");
  });

  it("at the finish", () => {
    const r = catchUpPace(3000, 10, 2900, 10)!;
    expect(r.status).toBe("finished");
    expect(r.remainingKm).toBe(0);
    expect(r.requiredPaceSecPerKm).toBeNull();
  });

  it("at the start the required pace is the planned pace", () => {
    const r = catchUpPace(3000, 10, 0, 0)!;
    expect(r.requiredPaceSecPerKm).toBe(300);
    expect(r.gapSecPerKm).toBe(0);
  });

  it("rejects invalid input", () => {
    expect(catchUpPace(0, 10, 0, 0)).toBeNull();
    expect(catchUpPace(3000, 0, 0, 0)).toBeNull();
    expect(catchUpPace(3000, 10, -1, 5)).toBeNull();
    expect(catchUpPace(3000, 10, 100, -1)).toBeNull();
    expect(catchUpPace(3000, 10, 100, 10.1)).toBeNull();
    expect(catchUpPace(NaN, 10, 100, 5)).toBeNull();
    expect(catchUpPace(3000, Infinity, 100, 5)).toBeNull();
  });

  it("property: required pace × remaining km + elapsed = goal time", () => {
    for (const [goal, dist, el, at] of [[12000, 42.195, 5000, 20], [5400, 15, 1000, 3.3], [900, 3, 100, 0.5]] as const) {
      const r = catchUpPace(goal, dist, el, at)!;
      expect(r.requiredPaceSecPerKm! * r.remainingKm + el).toBeCloseTo(goal, 6);
    }
  });
});
