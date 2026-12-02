import { describe, expect, it } from "vitest";
import { parseTimeOfDay } from "./calculators";
import { raceMorningPlan } from "./race-morning";

const base = { travelMin: 40, prepMin: 60, venueMin: 45, warmupMin: 15 };

describe("raceMorningPlan", () => {
  it("works backwards from a 10:00 start", () => {
    const plan = raceMorningPlan({ startSeconds: parseTimeOfDay("10:00")!, ...base })!;
    expect(plan.map((s) => [s.id, s.clock])).toEqual([
      ["wake", "07:10:00"],
      ["leave", "08:10:00"],
      ["arrive", "08:50:00"],
      ["warmup", "09:35:00"],
      ["pen", "09:50:00"],
      ["start", "10:00:00"],
    ]);
    expect(plan.every((s) => !s.previousDay)).toBe(true);
    expect(plan[0]!.minutesBefore).toBe(170);
  });

  it("an early start crosses midnight and flags the previous day", () => {
    const plan = raceMorningPlan({ startSeconds: parseTimeOfDay("1:00")!, ...base })!;
    expect(plan[0]!.clock).toBe("22:10:00");
    expect(plan[0]!.previousDay).toBe(true);
    expect(plan.at(-1)!.previousDay).toBe(false);
  });

  it("zero travel and preparation are valid", () => {
    const plan = raceMorningPlan({ startSeconds: 36000, travelMin: 0, prepMin: 0, venueMin: 0, warmupMin: 0 })!;
    expect(plan[0]!.clock).toBe("09:50:00");
  });

  it("rejects non-finite, negative, fractional and out-of-range input", () => {
    const start = 36000;
    expect(raceMorningPlan({ startSeconds: NaN, ...base })).toBeNull();
    expect(raceMorningPlan({ startSeconds: 86400, ...base })).toBeNull();
    expect(raceMorningPlan({ startSeconds: start, ...base, travelMin: -1 })).toBeNull();
    expect(raceMorningPlan({ startSeconds: start, ...base, travelMin: 1.5 })).toBeNull();
    expect(raceMorningPlan({ startSeconds: start, ...base, prepMin: Infinity })).toBeNull();
    expect(raceMorningPlan({ startSeconds: start, ...base, venueMin: 181 })).toBeNull();
    expect(raceMorningPlan({ startSeconds: start, ...base, warmupMin: 61 })).toBeNull();
  });
});
