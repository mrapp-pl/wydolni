import { describe, expect, it } from "vitest";
import type { NutritionCalendarCell } from "@wydolni/core/nutrition-calendar";
import { cellLabel } from "./NutritionCalendar";

const base: NutritionCalendarCell = {
  date: "2026-12-07",
  inMonth: true,
  logged: false,
  completeness: "empty",
  eatenKcal: 0,
  targetKcal: null,
  open: false,
  status: null,
  ratio: null,
  trained: false,
  training: null,
  weightKg: null,
  sleepLogged: false,
  plannedTitle: null,
  plannedDistanceM: null,
  races: [],
  keyDayCarbs: null, raceWeekCarbs: null,
};

describe("cellLabel", () => {
  it("says the day was not logged instead of reading a zero", () => {
    expect(cellLabel(base, false)).toContain("Brak zapisanych");
  });

  it("announces kcal, the target and the status of a logged day", () => {
    const label = cellLabel({ ...base, logged: true, eatenKcal: 2100, targetKcal: 2200, status: "onTarget" }, false);
    expect(label).toContain("2100");
    expect(label).toContain("2200");
    expect(label.split(". ").length).toBeGreaterThanOrEqual(4);
  });

  it("announces a planned or missed session even when nothing was logged", () => {
    expect(cellLabel({ ...base, training: "planned" }, false)).toContain("trening zaplanowany");
    expect(cellLabel({ ...base, training: "missed" }, false)).toContain("trening niezrealizowany");
  });

  it("announces a done session on a logged day", () => {
    expect(cellLabel({ ...base, logged: true, eatenKcal: 1800, trained: true, training: "done" }, false)).toContain("trening zrobiony");
  });

  it("mentions a race with name and km, and a muted one with its status", () => {
    const label = cellLabel({ ...base, races: [{ name: "Półmaraton Warszawski", distanceM: 21097.5, status: "planned" }, { name: "Cross", distanceM: 5000, status: "dns" }] }, false);
    expect(label).toContain("start: Półmaraton Warszawski, 21,1 km");
    expect(label).toContain("start: Cross, 5 km (bez startu)");
  });
});

describe("cellLabel key day carbs", () => {
  const logged = { ...base, logged: true, eatenKcal: 2600, targetKcal: 2700, status: "onTarget" as const };
  it("says in words whether a key day reached the carbohydrate range", () => {
    expect(cellLabel({ ...logged, keyDayCarbs: "met" }, false)).toContain("węglowodany w zalecanym zakresie");
    expect(cellLabel({ ...logged, keyDayCarbs: "low" }, false)).toContain("węglowodany poniżej zalecanego zakresu");
  });
  it("adds nothing on other days", () => {
    expect(cellLabel(logged, false)).not.toContain("dzień kluczowy");
  });
});

describe("cellLabel partly logged", () => {
  it("says a partly logged day may be incomplete, and not otherwise", () => {
    const logged = { ...base, logged: true, eatenKcal: 500, targetKcal: 2000 };
    expect(cellLabel({ ...logged, completeness: "partial" }, false)).toContain("możliwe, że zapisane częściowo");
    expect(cellLabel({ ...logged, completeness: "likely" }, false)).not.toContain("częściowo");
  });
});
