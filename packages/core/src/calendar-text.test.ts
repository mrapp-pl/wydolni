import { describe, expect, it } from "vitest";
import { type CalendarTextEnv, cellLabel, dayLines, raceLines, raceWeekCarbsLine, weekRow, weekRowLabel } from "./calendar-text";
import type { NutritionCalendarCell } from "./nutrition-calendar";

// Echoes the key and params so each branch is visible without the Polish copy.
const env: CalendarTextEnv = {
  t: (key, params) => (params ? `${key.replace("nutrition.", "")}(${Object.values(params).join(",")})` : key.replace("nutrition.", "")),
  fmt: (v, d) => v.toFixed(d).replace(".", ","),
};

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
  keyDayCarbs: null,
  raceWeekCarbs: null,
};
const logged: NutritionCalendarCell = { ...base, logged: true, completeness: "likely", eatenKcal: 2100, targetKcal: 2200, status: "onTarget" };
const parts = (s: string) => s.split(". ").slice(1);

describe("cellLabel", () => {
  it("not logged: says so, never a zero", () => {
    expect(parts(cellLabel(env, base, false))).toEqual(["calendar.notLogged"]);
  });
  it("logged: kcal, target, status", () => {
    expect(parts(cellLabel(env, logged, false))).toEqual(["kcal(2100)", "calendar.ofTarget(2200)", "calendar.status.onTarget"]);
  });
  it("open day says open instead of a status", () => {
    expect(parts(cellLabel(env, { ...logged, open: true }, false))).toContain("calendar.status.open");
    expect(cellLabel(env, { ...logged, open: true }, false)).not.toContain("status.onTarget");
  });
  it("partial day is announced", () => {
    expect(parts(cellLabel(env, { ...logged, completeness: "partial" }, false))).toContain("calendar.partial");
  });
  it("training: planned state wins over the plain trained flag, which is the fallback", () => {
    expect(parts(cellLabel(env, { ...logged, trained: true, training: "done" }, false))).toContain("calendar.training.done");
    expect(parts(cellLabel(env, { ...logged, trained: true }, false))).toContain("calendar.trained");
    expect(parts(cellLabel(env, { ...base, training: "missed" }, false))).toEqual(["calendar.notLogged", "calendar.training.missed"]);
  });
  it("key day and race week carbs", () => {
    const l = cellLabel(env, { ...logged, keyDayCarbs: "low", raceWeekCarbs: { raceName: "Cross", daysBefore: 3, carbsRangeG: { min: 400, max: 500 } } }, false);
    expect(l).toContain("calendar.keyDay.low");
    expect(l).toContain("calendar.raceWeekCarbs.inDays(Cross,3,400,500)");
  });
  it("race week carbs is also read on an unlogged day", () => {
    expect(cellLabel(env, { ...base, raceWeekCarbs: { raceName: "Cross", daysBefore: 1, carbsRangeG: { min: 400, max: 500 } } }, false)).toContain("calendar.raceWeekCarbs.tomorrow(Cross,1,400,500)");
  });
  it("weight and sleep marks only with the health flag, on logged and unlogged days", () => {
    expect(cellLabel(env, logged, false)).not.toContain("sleep");
    expect(parts(cellLabel(env, logged, true)).slice(-2)).toEqual(["calendar.weightNotLogged", "calendar.sleepNotLogged"]);
    expect(parts(cellLabel(env, { ...base, weightKg: 70, sleepLogged: true }, true))).toEqual(["calendar.notLogged", "calendar.weight(70,0)", "calendar.sleepLogged"]);
  });
});

describe("raceLines", () => {
  it("planned race: name and km; no km: name only; other status: status in brackets", () => {
    const c = { ...base, races: [{ name: "A", distanceM: 10000, status: "planned" as const }, { name: "B", distanceM: null, status: "planned" as const }, { name: "C", distanceM: 5000, status: "dns" as const }] };
    expect(raceLines(env, c)).toEqual(["calendar.race(A,10,0)", "calendar.raceNoKm(B)", "calendar.race(C,5,0) (calendar.raceStatus.dns)"]);
  });
});

describe("raceWeekCarbsLine", () => {
  it("uses the tomorrow wording only for one day before", () => {
    expect(raceWeekCarbsLine(env, { raceName: "X", daysBefore: 1, carbsRangeG: { min: 1, max: 2 } })).toContain("tomorrow");
    expect(raceWeekCarbsLine(env, { raceName: "X", daysBefore: 2, carbsRangeG: { min: 1, max: 2 } })).toContain("inDays");
  });
});

describe("dayLines", () => {
  it("joins kcal and target on the first line and lists the plan", () => {
    const lines = dayLines(env, { ...logged, plannedTitle: "Easy run", plannedDistanceM: 8000 }, false);
    expect(lines[0]).toBe("kcal(2100) · calendar.ofTarget(2200)");
    expect(lines).toContain("calendar.plannedSession(Easy run · calendar.plannedKm(8,0))");
  });
  it("unlogged day says so; weight is shown whenever logged, the not-logged marks need the health flag", () => {
    expect(dayLines(env, base, false)).toEqual(["calendar.notLogged"]);
    expect(dayLines(env, { ...base, weightKg: 70 }, false)).toContain("calendar.weight(70,0)");
    expect(dayLines(env, base, true)).toEqual(["calendar.notLogged", "calendar.weightNotLogged", "calendar.sleepNotLogged"]);
  });
});

describe("training by kind", () => {
  it("names each kind in the label and the day lines", () => {
    const c = { ...base, training: "done" as const, sessions: [{ kind: "run" as const, state: "done" as const }, { kind: "strength" as const, state: "planned" as const }] };
    expect(cellLabel(env, c, false)).toContain("calendar.session.run.done. calendar.session.strength.planned");
    expect(dayLines(env, c, false)).toEqual(["calendar.notLogged", "calendar.session.run.done", "calendar.session.strength.planned"]);
  });
});

describe("weekRow (#2443)", () => {
  const today = "2026-12-07";

  it("a planned day: the plan and its state on one line, no empty marks", () => {
    const c = { ...base, date: "2026-12-09", plannedTitle: "Bieg spokojny", plannedDistanceM: 8000, training: "planned" as const };
    expect(weekRow(env, c, true, today)).toEqual({ title: "Bieg spokojny · calendar.plannedKm(8,0)", detail: null });
    const both = { ...c, sessions: [{ kind: "run" as const, state: "planned" as const }, { kind: "strength" as const, state: "planned" as const }] };
    expect(weekRow(env, both, true, today).title).toBe("Bieg spokojny · calendar.plannedKm(8,0) · calendar.session.strength.planned");
    expect(weekRow(env, { ...c, sessions: [{ kind: "run", state: "done" }] }, true, today).title).toContain("calendar.session.run.done");
  });

  it("a day without training says so; a past or current one also says no meals are logged", () => {
    expect(weekRow(env, base, false, today)).toEqual({ title: "calendar.weekRow.free", detail: "calendar.weekRow.noMeals" });
  });

  it("logged numbers are short marks, weight and sleep included", () => {
    const c = { ...logged, completeness: "partial" as const, weightKg: 66.4, sleepLogged: true };
    expect(weekRow(env, c, true, today).detail).toBe("kcal(2100) · calendar.status.onTarget · calendar.weekRow.partial · calendar.kg(66,4) · calendar.weekRow.sleep");
    expect(weekRow(env, { ...c, open: true }, false, today).detail).toBe("kcal(2100) · calendar.status.open · calendar.weekRow.partial · calendar.kg(66,4)");
  });

  it("the spoken label names the session the row shows", () => {
    const c = { ...base, plannedTitle: "Bieg spokojny", plannedDistanceM: 8000, training: "planned" as const };
    expect(weekRowLabel(env, c, false)).toBe(`${cellLabel(env, c, false)}. calendar.plannedSession(Bieg spokojny · calendar.plannedKm(8,0))`);
    expect(weekRowLabel(env, base, false)).toBe(cellLabel(env, base, false));
  });

  it("a race leads the line", () => {
    const c = { ...base, races: [{ name: "A", distanceM: 10000, status: "planned" as const }] };
    expect(weekRow(env, c, false, today).title).toBe("Calendar.race(A,10,0)");
  });
});

describe("without the nutrition consent", () => {
  const off: CalendarTextEnv = { ...env, food: false };
  const day: NutritionCalendarCell = { ...logged, completeness: "partial", keyDayCarbs: "low", plannedTitle: "Bieg progowy", plannedDistanceM: 10000, training: "planned" };
  it("no text says anything about meals, also that they are missing", () => {
    for (const c of [day, { ...base, training: "planned" as const }]) {
      const all = [cellLabel(off, c, true), weekRowLabel(off, c, true), ...dayLines(off, c, true), JSON.stringify(weekRow(off, c, true, c.date))].join(" ");
      expect(all).not.toMatch(/kcal|notLogged|noMeals|status\.|partial|Target|keyDay|raceWeek/);
      expect(all).toContain("calendar.training.planned");
    }
  });
});
