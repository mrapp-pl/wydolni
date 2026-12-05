import { describe, expect, it } from "vitest";
import { dayAriaLabel, dayHref } from "./WeekView";

const day = (over = {}) => ({ date: "2026-12-02", plannedKm: 0, doneKm: 0, isToday: false, missed: false, ...over });

describe("WeekView day rows", () => {
  it("reads the full sentence with plan and result", () => {
    expect(dayAriaLabel(day({ plannedKm: 8, doneKm: 8.4 }))).toBe("środa 2 grudnia, zaplanowano 8 km, wykonano 8,4 km");
  });

  it("covers planned only, missed, done only and rest", () => {
    expect(dayAriaLabel(day({ plannedKm: 6 }))).toBe("środa 2 grudnia, zaplanowano 6 km");
    expect(dayAriaLabel(day({ plannedKm: 6, missed: true }))).toBe("środa 2 grudnia, zaplanowano 6 km, nie wykonano");
    expect(dayAriaLabel(day({ doneKm: 5 }))).toBe("środa 2 grudnia, wykonano 5 km");
    expect(dayAriaLabel(day())).toBe("środa 2 grudnia, wolne");
  });

  it("marks today in the label", () => {
    expect(dayAriaLabel(day({ isToday: true }))).toBe("środa 2 grudnia, wolne, dziś");
  });

  it("links a day with a run to the journal and the rest to the plan", () => {
    expect(dayHref(day({ doneKm: 3 }))).toBe("/app/dziennik");
    expect(dayHref(day({ plannedKm: 3 }))).toBe("/app/plan");
  });
});
