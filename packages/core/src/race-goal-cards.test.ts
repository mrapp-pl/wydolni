import { describe, expect, it } from "vitest";
import { raceGoalCards, type RaceGoalCardsInput } from "./race-goal-cards";

const base: RaceGoalCardsInput = { priority: "A", finished: false, goalS: 3000, distanceKm: 10, days: 20, today: "2026-12-06", runs: [] };

describe("raceGoalCards", () => {
  it("shows the goal check (with not_enough_data when there are no runs) for 10 km", () => {
    const r = raceGoalCards(base);
    expect(r.goalCheck?.verdict).toBe("not_enough_data");
    expect(r.readiness).toBeNull();
  });

  it("shows readiness only for a marathon with goal A within 8 weeks", () => {
    const m = { ...base, distanceKm: 42.195, goalS: 14400 };
    expect(raceGoalCards(m).readiness?.status).toBe("no_data");
    expect(raceGoalCards(m).goalCheck).toBeNull();
    expect(raceGoalCards({ ...m, priority: "B" }).readiness).toBeNull();
    expect(raceGoalCards({ ...m, days: 80 }).readiness).toBeNull();
  });

  it("shows nothing without a goal, after the start or for a finished race", () => {
    for (const patch of [{ goalS: null }, { days: 0 }, { days: -3 }, { finished: true }, { distanceKm: 30 }]) {
      expect(raceGoalCards({ ...base, ...patch })).toEqual({ readiness: null, goalCheck: null });
    }
  });
});
