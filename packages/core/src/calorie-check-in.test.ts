import { describe, expect, it } from "vitest";
import type { AdaptiveTdee } from "./adaptive-tdee";
import { CHECK_IN, calorieCheckIn, calorieCheckInDue } from "./calorie-check-in";

const tdee = (over: Partial<AdaptiveTdee> = {}): AdaptiveTdee => ({
  tdee: 2500,
  low: 2350,
  high: 2650,
  source: "adaptive",
  adaptive: 2500,
  adaptiveSe: 70,
  formula: 2450,
  dataWeight: 0.9,
  trendKgPerWeek: -0.2,
  trendKg: 78,
  avgIntakeKcal: 2200,
  weighIns: 24,
  intakeDays: 24,
  windowDays: 28,
  missing: { weighIns: 0, intakeDays: 0, spanDays: 0 },
  ...over,
});
const base = { currentTargetKcal: 2100, plannedWeeklyChangeKg: -0.5 };

describe("calorieCheckIn", () => {
  it("is hidden with thin data or a formula-only estimate", () => {
    expect(calorieCheckIn({ ...base, tdee: tdee({ source: "formula" }) })).toBeNull();
    expect(calorieCheckIn({ ...base, tdee: tdee({ source: "none" }) })).toBeNull();
    expect(calorieCheckIn({ ...base, tdee: tdee({ missing: { weighIns: 3, intakeDays: 0, spanDays: 0 } }) })).toBeNull();
    expect(calorieCheckIn({ ...base, tdee: tdee({ trendKgPerWeek: null }) })).toBeNull();
  });

  it("accepts a blended (medium-confidence) estimate", () => {
    expect(calorieCheckIn({ ...base, tdee: tdee({ source: "blended", low: 2000, high: 3000 }) })).not.toBeNull();
  });

  it("is hidden when the gap is within noise", () => {
    expect(calorieCheckIn({ ...base, tdee: tdee({ trendKgPerWeek: -0.45 }) })).toBeNull(); // ~55 kcal/day
    expect(calorieCheckIn({ ...base, tdee: tdee({ trendKgPerWeek: -0.5 }) })).toBeNull();
  });

  it("suggests a small cut when loss is slower than planned, capped at 150 kcal", () => {
    const s = calorieCheckIn({ ...base, tdee: tdee({ trendKgPerWeek: -0.2 }) }); // raw ≈ −330
    expect(s).toMatchObject({ changeKcal: -CHECK_IN.maxChangeKcal, newTargetKcal: 1950, reason: "slower-than-planned" });
  });

  it("rounds to 25 kcal steps below the cap", () => {
    const s = calorieCheckIn({ ...base, tdee: tdee({ trendKgPerWeek: -0.36 }) }); // raw ≈ −154 → capped 150
    expect(s?.changeKcal).toBe(-150);
    const t = calorieCheckIn({ ...base, tdee: tdee({ trendKgPerWeek: -0.4 }) }); // raw ≈ −110 → −100
    expect(t?.changeKcal).toBe(-100);
  });

  it("suggests a small increase when loss is faster than planned", () => {
    const s = calorieCheckIn({ ...base, tdee: tdee({ trendKgPerWeek: -0.8 }) }); // raw ≈ +330 → +150
    expect(s).toMatchObject({ changeKcal: 150, newTargetKcal: 2250, reason: "faster-than-planned" });
  });

  it("works for maintenance (planned 0) when the trend drifts up", () => {
    const s = calorieCheckIn({ currentTargetKcal: 2500, plannedWeeklyChangeKg: 0, tdee: tdee({ trendKgPerWeek: 0.2 }) });
    expect(s?.changeKcal).toBe(-150);
  });

  it("never goes below the floor", () => {
    const near = calorieCheckIn({ ...base, floorKcal: 2000, tdee: tdee({ trendKgPerWeek: -0.2 }) });
    expect(near?.changeKcal).toBe(-100);
    expect(near?.newTargetKcal).toBe(2000);
    expect(calorieCheckIn({ ...base, floorKcal: 2100, tdee: tdee({ trendKgPerWeek: -0.2 }) })).toBeNull();
    expect(calorieCheckIn({ ...base, floorKcal: 2400, tdee: tdee({ trendKgPerWeek: -0.2 }) })).toBeNull();
  });

  it("still allows an increase when the target is below the floor", () => {
    const s = calorieCheckIn({ ...base, floorKcal: 2400, tdee: tdee({ trendKgPerWeek: -0.8 }) });
    expect(s?.changeKcal).toBe(150);
  });

  it("rejects invalid inputs", () => {
    expect(calorieCheckIn({ ...base, currentTargetKcal: 0, tdee: tdee() })).toBeNull();
    expect(calorieCheckIn({ ...base, plannedWeeklyChangeKg: Number.NaN, tdee: tdee() })).toBeNull();
  });
});

describe("calorieCheckInDue", () => {
  it("is due when never shown and after 7 days, not before", () => {
    expect(calorieCheckInDue(null, "2026-12-07")).toBe(true);
    expect(calorieCheckInDue(undefined, "2026-12-07")).toBe(true);
    expect(calorieCheckInDue("2026-12-01", "2026-12-07")).toBe(false);
    expect(calorieCheckInDue("2026-11-30", "2026-12-07")).toBe(true);
  });
});
