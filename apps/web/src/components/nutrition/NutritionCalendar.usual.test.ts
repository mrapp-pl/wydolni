import { describe, expect, it } from "vitest";
import type { NutritionCalendarCell } from "@wydolni/core/nutrition-calendar";
import { usualLines } from "./NutritionCalendar";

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

describe("usualLines", () => {
  it("says the value and the usual in neutral words", () => {
    const lines = usualLines({ ...base, usual: [{ key: "sleep", state: "ok", value: 7.2, usual: 6.8, diff: 0.4, direction: "above" }, { key: "rhr", state: "ok", value: 52, usual: 50, diff: 2, direction: "above" }] });
    expect(lines).toEqual(["Sen: 7,2 h, zwykle 6,8 h", "Tętno spoczynkowe: 52 bpm, zwykle 50 bpm"]);
  });
  it("is empty without history", () => {
    expect(usualLines(base)).toEqual([]);
  });
});
