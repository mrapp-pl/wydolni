import { describe, expect, it } from "vitest";
import { calendarTrainingFacts } from "./calendar-training";

const plan = (over: Record<string, unknown>) => ({ day: "2026-12-06", status: "planned", planned_distance_m: null, title: null, catalog_unit_id: null, ...over }) as never;
const act = (sport: string, local_date = "2026-12-06") => ({ local_date, sport }) as never;

describe("calendarTrainingFacts (#1395)", () => {
  it("counts a logged bike or strength session as done", () => {
    expect(calendarTrainingFacts("2026-12-06", [act("bike")], []).trained).toBe(true);
    expect(calendarTrainingFacts("2026-12-06", [act("strength")], null).trained).toBe(true);
  });
  it("ignores activities from other days", () => {
    expect(calendarTrainingFacts("2026-12-06", [act("run", "2026-12-05")], []).trained).toBe(false);
  });
  it("counts a done plan day as trained", () => {
    expect(calendarTrainingFacts("2026-12-06", [], [plan({ status: "done" })]).trained).toBe(true);
  });
  it("counts a session done in another form (\"changed\") as trained, also without a journal entry", () => {
    const facts = calendarTrainingFacts("2026-12-06", [], [plan({ status: "changed", title: "Easy" })]);
    expect(facts.trained).toBe(true);
    expect(facts.sessions).toEqual([{ kind: "run", planned: true, done: true }]);
  });
  it("marks a 0 km titled session as planned", () => {
    expect(calendarTrainingFacts("2026-12-06", [], [plan({ title: "Strength A" })]).trainingPlanned).toBe(true);
    expect(calendarTrainingFacts("2026-12-06", [], [plan({ planned_distance_m: 8000 })]).trainingPlanned).toBe(true);
  });
  it("does not mark skipped, empty or other-day plan rows", () => {
    expect(calendarTrainingFacts("2026-12-06", [], [plan({ status: "skipped", title: "x" })]).trainingPlanned).toBe(false);
    expect(calendarTrainingFacts("2026-12-06", [], [plan({ title: "  " })]).trainingPlanned).toBe(false);
    expect(calendarTrainingFacts("2026-12-06", [], [plan({ day: "2026-12-07", title: "x" })]).trainingPlanned).toBe(false);
    expect(calendarTrainingFacts("2026-12-06", null, null)).toEqual({ trained: false, trainingPlanned: false, sessions: [], plannedTitle: null, plannedDistanceM: null });
  });
  it("returns the planned headline and distance of a non-skipped day (#1396)", () => {
    const r = calendarTrainingFacts("2026-12-06", [], [plan({ status: "skipped", title: "Skipped" }), plan({ title: " Easy ", planned_distance_m: 8000 })]);
    expect(r.plannedTitle).toBe("Easy");
    expect(r.plannedDistanceM).toBe(8000);
  });
  it("splits the day into running and strength", () => {
    const facts = calendarTrainingFacts("2026-12-06", [act("trail_run")], [plan({ title: "Easy" })], [{ day: "2026-12-06", done: false }]);
    expect(facts.sessions).toEqual([
      { kind: "run", planned: false, done: true },
      { kind: "run", planned: true, done: false },
      { kind: "strength", planned: true, done: false },
    ]);
    expect(calendarTrainingFacts("2026-12-06", [act("ride")], []).sessions).toEqual([{ kind: "other", planned: false, done: true }]);
  });
});
