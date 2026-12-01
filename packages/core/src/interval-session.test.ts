import { describe, expect, it } from "vitest";
import { intervalSession } from "./interval-session";

describe("intervalSession", () => {
  it("6 × 400 m at 4:00/km with 90 s rest", () => {
    const r = intervalSession({ reps: 6, segmentM: 400, paceSPerKm: 240, restSeconds: 90 })!;
    expect(r.workKm).toBeCloseTo(2.4, 9);
    expect(r.segmentSeconds).toBeCloseTo(96, 9);
    expect(r.workSeconds).toBeCloseTo(576, 9);
    expect(r.restSeconds).toBe(450); // 5 przerw, nie 6
    expect(r.totalSeconds).toBeCloseTo(1026, 9);
    expect(r.workToRest).toBeCloseTo(576 / 450, 9);
  });
  it("single rep has no rest; zero rest gives null ratio", () => {
    const one = intervalSession({ reps: 1, segmentM: 1000, paceSPerKm: 300, restSeconds: 120 })!;
    expect(one.restSeconds).toBe(0);
    expect(one.workToRest).toBeNull();
    expect(intervalSession({ reps: 4, segmentM: 800, paceSPerKm: 270, restSeconds: 0 })!.workToRest).toBeNull();
  });
  it("returns null out of range", () => {
    const ok = { reps: 6, segmentM: 400, paceSPerKm: 240, restSeconds: 90 };
    expect(intervalSession({ ...ok, reps: 0 })).toBeNull();
    expect(intervalSession({ ...ok, reps: 2.5 })).toBeNull();
    expect(intervalSession({ ...ok, reps: 101 })).toBeNull();
    expect(intervalSession({ ...ok, segmentM: 49 })).toBeNull();
    expect(intervalSession({ ...ok, paceSPerKm: 100 })).toBeNull();
    expect(intervalSession({ ...ok, restSeconds: -1 })).toBeNull();
    expect(intervalSession({ ...ok, restSeconds: Number.NaN })).toBeNull();
  });
});
