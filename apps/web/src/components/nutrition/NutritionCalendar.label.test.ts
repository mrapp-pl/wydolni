import { describe, expect, it } from "vitest";
import type { NutritionCalendarCell } from "@wydolni/core/nutrition-calendar";
import { cellLabel } from "./NutritionCalendar";
import { dayLines } from "@wydolni/core/calendar-text";
import { t } from "@wydolni/ui-tokens/i18n";
import { fmt } from "./format";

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

describe("shared calendar text keys", () => {
  it("every key used by core/calendar-text exists in the Polish copy (a missing key would print as the key)", () => {
    const env = { t: (k: string, p?: Record<string, string | number>) => t(k as never, p), fmt };
    const races = (["planned", "dns", "dnf", "finished"] as const).map((status) => ({ name: "R", distanceM: 10000, status }));
    const cells: NutritionCalendarCell[] = [];
    for (const training of [null, "done", "planned", "missed"] as const)
      for (const status of ["onTarget", "under", "over"] as const)
        for (const keyDayCarbs of ["met", "low", null] as const)
          cells.push({ ...base, logged: true, completeness: "partial", targetKcal: 2000, status, training, trained: true, keyDayCarbs, weightKg: 70, sleepLogged: true, plannedTitle: "x", plannedDistanceM: 5000, races, raceWeekCarbs: { raceName: "R", daysBefore: 2, carbsRangeG: { min: 1, max: 2 } } });
    for (const kind of ["run", "strength", "other"] as const) for (const state of ["done", "planned", "missed"] as const) cells.push({ ...base, training: state, sessions: [{ kind, state }] });
    cells.push({ ...base, races, raceWeekCarbs: { raceName: "R", daysBefore: 1, carbsRangeG: { min: 1, max: 2 } } }, { ...base, logged: true, open: true });
    for (const c of cells) for (const health of [true, false]) {
      expect(cellLabel(c, health)).not.toMatch(/nutrition\./);
      expect(dayLines(env, c, health).join(" ")).not.toMatch(/nutrition\./);
    }
  });
});
