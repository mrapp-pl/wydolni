import { describe, expect, it } from "vitest";
import { isOpenDay } from "./local-day";
import { PARTIAL_DAY_MAX_MEALS, PARTIAL_DAY_MAX_RATIO, calendarGridMove, dayCompleteness, keyDayCarbsStatus, dayRaces, daySessionMarks, calendarWeekOf, calendarWeekSummary, kcalBarFraction, nutritionCalendarMonth, raceWeekCarbs, trainingMarker, type NutritionDayFacts } from "./nutrition-calendar";

const f = (eatenKcal: number, targetKcal: number | null, extra: Partial<NutritionDayFacts> = {}): NutritionDayFacts => ({ eatenKcal, mealCount: 3, targetKcal, ...extra });

describe("nutritionCalendarMonth", () => {
  it("builds Monday-first full weeks and flags days outside the month", () => {
    const m = nutritionCalendarMonth("2026-12-15", new Map());
    expect(m.month).toBe("2026-12-01");
    expect(m.weeks[0]![0]!.date).toBe("2026-11-30");
    expect(m.weeks[0]![0]!.inMonth).toBe(false);
    expect(m.weeks[0]![1]!.inMonth).toBe(true);
    expect(m.weeks.every((w) => w.length === 7)).toBe(true);
    expect(m.summary).toEqual({ loggedDays: 0, onTargetDays: 0, averageKcal: null, partialDays: 0, keyDays: { met: 0, total: 0 } });
  });

  it("classifies days against the target and summarises only logged days of the month", () => {
    const facts = new Map<string, NutritionDayFacts>([
      ["2026-12-01", f(2000, 2000)],
      ["2026-12-02", f(1500, 2000, { trained: true })],
      ["2026-12-03", f(2600, 2000, { weightKg: 70.4 })],
      ["2026-11-30", f(1000, 2000)], // outside the month: shown, not counted
    ]);
    const m = nutritionCalendarMonth("2026-12-01", facts);
    const cells = new Map(m.weeks.flat().map((c) => [c.date, c]));
    expect(cells.get("2026-12-01")).toMatchObject({ status: "onTarget", logged: true, ratio: 1 });
    expect(cells.get("2026-12-02")).toMatchObject({ status: "under", trained: true });
    expect(cells.get("2026-12-03")).toMatchObject({ status: "over", weightKg: 70.4 });
    expect(cells.get("2026-11-30")).toMatchObject({ logged: true, inMonth: false });
    expect(m.summary).toEqual({ loggedDays: 3, onTargetDays: 1, averageKcal: 2033, partialDays: 0, keyDays: { met: 0, total: 0 } });
  });

  it("keeps status null without a target and ignores invalid or empty days", () => {
    const facts = new Map<string, NutritionDayFacts>([
      ["2026-12-04", f(1800, null)],
      ["2026-12-05", f(Number.NaN, 2000)],
      ["2026-12-06", { eatenKcal: 0, mealCount: 0, targetKcal: 2000 }],
      ["2026-12-07", f(1900, 0)],
    ]);
    const cells = new Map(nutritionCalendarMonth("2026-12-01", facts).weeks.flat().map((c) => [c.date, c]));
    expect(cells.get("2026-12-04")).toMatchObject({ logged: true, status: null, ratio: null, targetKcal: null });
    expect(cells.get("2026-12-05")).toMatchObject({ logged: false, eatenKcal: 0 });
    expect(cells.get("2026-12-06")).toMatchObject({ logged: false, status: null });
    expect(cells.get("2026-12-07")).toMatchObject({ logged: true, status: null, targetKcal: null });
  });

  it("rejects a malformed date", () => {
    expect(() => nutritionCalendarMonth("2026-13-01", new Map())).toThrow();
  });
});

describe("training marker and week row", () => {
  it("marks done, missed and planned by comparing with today", () => {
    expect(trainingMarker("2026-12-02", { trained: true, trainingPlanned: true }, "2026-12-06")).toBe("done");
    expect(trainingMarker("2026-12-02", { trainingPlanned: true }, "2026-12-06")).toBe("missed");
    expect(trainingMarker("2026-12-06", { trainingPlanned: true }, "2026-12-06")).toBe("planned");
    expect(trainingMarker("2026-12-08", { trainingPlanned: true }, "2026-12-06")).toBe("planned");
    expect(trainingMarker("2026-12-02", {}, "2026-12-06")).toBeNull();
    expect(trainingMarker("2026-12-02", undefined, "2026-12-06")).toBeNull();
    // unknown today: never "missed"
    expect(trainingMarker("2026-12-02", { trainingPlanned: true }, null)).toBe("planned");
  });

  it("puts the marker on month cells and finds the week row of a date", () => {
    const facts = new Map<string, NutritionDayFacts>([
      ["2026-12-02", { eatenKcal: 0, mealCount: 0, targetKcal: 2000, trainingPlanned: true }],
      ["2026-12-03", { eatenKcal: 0, mealCount: 0, targetKcal: 2000, trained: true }],
    ]);
    const m = nutritionCalendarMonth("2026-12-01", facts, "2026-12-06");
    const cells = new Map(m.weeks.flat().map((c) => [c.date, c]));
    expect(cells.get("2026-12-02")!.training).toBe("missed");
    expect(cells.get("2026-12-03")!.training).toBe("done");
    expect(cells.get("2026-12-04")!.training).toBeNull();
    const week = calendarWeekOf(m, "2026-12-03")!;
    expect(week.map((c) => c.date)).toEqual(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(calendarWeekOf(m, "2027-03-01")).toBeNull();
  });
});

describe("kcalBarFraction", () => {
  it("is 0 when not logged or no target, caps at 1", () => {
    expect(kcalBarFraction({ logged: false, ratio: null })).toBe(0);
    expect(kcalBarFraction({ logged: true, ratio: null })).toBe(0);
    expect(kcalBarFraction({ logged: true, ratio: 0.5 })).toBe(0.5);
    expect(kcalBarFraction({ logged: true, ratio: 1.4 })).toBe(1);
  });
  it("is 0 for zero, negative and non-finite ratios and rounds to two decimals", () => {
    expect(kcalBarFraction({ logged: true, ratio: 0 })).toBe(0);
    expect(kcalBarFraction({ logged: true, ratio: -0.2 })).toBe(0);
    expect(kcalBarFraction({ logged: true, ratio: Number.NaN })).toBe(0);
    expect(kcalBarFraction({ logged: true, ratio: Number.POSITIVE_INFINITY })).toBe(0);
    expect(kcalBarFraction({ logged: true, ratio: 0.456 })).toBe(0.46);
  });
});

describe("calendarGridMove", () => {
  it("moves by days and weeks across month edges", () => {
    expect(calendarGridMove("2026-12-01", "ArrowLeft")).toBe("2026-11-30");
    expect(calendarGridMove("2026-12-31", "ArrowRight")).toBe("2027-01-01");
    expect(calendarGridMove("2026-12-06", "ArrowUp")).toBe("2026-11-29");
    expect(calendarGridMove("2026-12-06", "ArrowDown")).toBe("2026-12-13");
  });
  it("Home/End go to Monday/Sunday of the week", () => {
    expect(calendarGridMove("2026-12-06", "Home")).toBe("2026-11-30"); // Sunday -> Monday
    expect(calendarGridMove("2026-12-02", "End")).toBe("2026-12-06");
    expect(calendarGridMove("2026-11-30", "Home")).toBe("2026-11-30");
  });
  it("PageUp/PageDown change month and clamp the day", () => {
    expect(calendarGridMove("2026-03-31", "PageUp")).toBe("2026-02-28");
    expect(calendarGridMove("2026-12-15", "PageDown")).toBe("2027-01-15");
  });
  it("clamps to the leap day and wraps the year on PageUp/PageDown", () => {
    expect(calendarGridMove("2028-03-31", "PageUp")).toBe("2028-02-29");
    expect(calendarGridMove("2027-01-10", "PageUp")).toBe("2026-12-10");
  });
  it("keeps Sunday on End and moves End from Monday to Sunday", () => {
    expect(calendarGridMove("2026-12-06", "End")).toBe("2026-12-06");
    expect(calendarGridMove("2026-11-30", "End")).toBe("2026-12-06");
  });
  it("rejects an invalid date", () => {
    expect(() => calendarGridMove("2026-13-01", "ArrowLeft")).toThrow();
    expect(() => calendarGridMove("not-a-date", "Home")).toThrow();
  });
});

describe("open day (today)", () => {
  const facts = new Map<string, NutritionDayFacts>([
    ["2026-12-01", f(2000, 2000)],
    ["2026-12-02", f(2100, 2000)],
    ["2026-12-03", f(450, 2000)], // one breakfast so far
  ]);

  it("gives today no status and keeps it out of on-target days and the average", () => {
    const m = nutritionCalendarMonth("2026-12-01", facts, "2026-12-03");
    const today = m.weeks.flat().find((c) => c.date === "2026-12-03")!;
    expect(today).toMatchObject({ open: true, logged: true, status: null, eatenKcal: 450, targetKcal: 2000 });
    expect(kcalBarFraction(today)).toBeGreaterThan(0);
    expect(m.summary).toEqual({ loggedDays: 3, onTargetDays: 2, averageKcal: 2050, partialDays: 0, keyDays: { met: 0, total: 0 } });
  });

  it("leaves past days unchanged and works without a target or with an unknown today", () => {
    const past = nutritionCalendarMonth("2026-12-01", facts, "2026-12-10").weeks.flat().find((c) => c.date === "2026-12-03")!;
    expect(past).toMatchObject({ open: false, status: "under" });
    const none = nutritionCalendarMonth("2026-12-01", new Map([["2026-12-03", f(450, null)]]), "2026-12-03");
    expect(none.weeks.flat().find((c) => c.date === "2026-12-03")).toMatchObject({ open: true, status: null, ratio: null });
    expect(none.summary.averageKcal).toBeNull();
    expect(nutritionCalendarMonth("2026-12-01", facts).weeks.flat().some((c) => c.open)).toBe(false);
  });

  it("isOpenDay is true only for today", () => {
    expect(isOpenDay("2026-12-03", "2026-12-03")).toBe(true);
    expect(isOpenDay("2026-12-02", "2026-12-03")).toBe(false);
    expect(isOpenDay("2026-12-03", null)).toBe(false);
  });
});

describe("calendarWeekSummary", () => {
  const facts = new Map<string, NutritionDayFacts>([
    ["2026-12-01", f(2000, 2000)],
    ["2026-12-02", f(1500, 2000, { trainingPlanned: true, plannedTitle: "  Easy  ", plannedDistanceM: 8000 })],
    ["2026-12-09", f(1800, 2000)],
  ]);
  const m = nutritionCalendarMonth("2026-12-01", facts, "2026-12-03");

  it("counts only the seven visible days, not the month", () => {
    const w = calendarWeekSummary(calendarWeekOf(m, "2026-12-01")!);
    expect(w).toMatchObject({ loggedDays: 2, onTargetDays: 1, averageKcal: 1750 });
    expect(m.summary.loggedDays).toBe(3);
  });

  it("reports a week with data as having data even when other weeks are empty", () => {
    expect(calendarWeekSummary(calendarWeekOf(m, "2026-12-09")!).loggedDays).toBe(1);
    expect(calendarWeekSummary(calendarWeekOf(m, "2026-12-16")!)).toEqual({ loggedDays: 0, onTargetDays: 0, averageKcal: null, partialDays: 0, plannedSessions: 0 });
  });

  it("leaves today out of the average and counts sessions still ahead", () => {
    const open = nutritionCalendarMonth("2026-12-01", new Map([...facts, ["2026-12-03", f(500, 2000)]]), "2026-12-03");
    const w = calendarWeekSummary(calendarWeekOf(open, "2026-12-03")!);
    expect(w.loggedDays).toBe(3);
    expect(w.averageKcal).toBe(1750);
    expect(w.plannedSessions).toBe(0); // the planned day is in the past: missed, not ahead
    const ahead = nutritionCalendarMonth("2026-12-01", facts, "2026-12-01");
    expect(calendarWeekSummary(calendarWeekOf(ahead, "2026-12-01")!).plannedSessions).toBe(1);
  });

  it("carries the planned headline and distance on the cell", () => {
    const cell = m.weeks.flat().find((c) => c.date === "2026-12-02")!;
    expect(cell.plannedTitle).toBe("Easy");
    expect(cell.plannedDistanceM).toBe(8000);
    expect(m.weeks.flat().find((c) => c.date === "2026-12-01")!.plannedTitle).toBeNull();
  });
});

describe("sleepLogged marker (#1383)", () => {
  it("is true only for days flagged in the facts", () => {
    const m = nutritionCalendarMonth("2026-12-01", new Map([["2026-12-01", f(1800, 2000, { sleepLogged: true })], ["2026-12-02", f(1800, 2000)]]));
    const cells = m.weeks.flat();
    expect(cells.find((c) => c.date === "2026-12-01")!.sleepLogged).toBe(true);
    expect(cells.find((c) => c.date === "2026-12-02")!.sleepLogged).toBe(false);
    expect(cells.find((c) => c.date === "2026-12-03")!.sleepLogged).toBe(false);
  });
});

describe("races on the calendar", () => {
  const cell = (m: ReturnType<typeof nutritionCalendarMonth>, d: string) => m.weeks.flat().find((c) => c.date === d)!;

  it("shows two races on one day, planned first then the longer one, and ignores nameless ones", () => {
    const facts = new Map<string, NutritionDayFacts>([
      [
        "2026-12-13",
        {
          ...f(0, 2000),
          races: [
            { name: "  5 km parkrun ", distanceM: 5000, status: "planned" },
            { name: "Półmaraton", distanceM: 21097.5, status: "planned" },
            { name: "Old one", distanceM: 10000, status: "finished" },
            { name: "  ", distanceM: 10000, status: "planned" },
          ],
        },
      ],
    ]);
    const races = cell(nutritionCalendarMonth("2026-12-01", facts), "2026-12-13").races;
    expect(races.map((r) => r.name)).toEqual(["Półmaraton", "5 km parkrun", "Old one"]);
  });

  it("keeps non-planned races (muted by the UI, not hidden) and drops a bad distance to null", () => {
    const facts = new Map<string, NutritionDayFacts>([["2026-12-06", { eatenKcal: 0, mealCount: 0, targetKcal: null, races: [{ name: "Cross", distanceM: Number.NaN, status: "dns" }] }]]);
    expect(cell(nutritionCalendarMonth("2026-12-01", facts), "2026-12-06").races).toEqual([{ name: "Cross", distanceM: null, status: "dns" }]);
  });

  it("has no races for a day without any and for a race outside the grid", () => {
    const facts = new Map<string, NutritionDayFacts>([["2027-03-01", { eatenKcal: 0, mealCount: 0, targetKcal: null, races: [{ name: "Far", distanceM: 10000, status: "planned" }] }]]);
    const m = nutritionCalendarMonth("2026-12-01", facts);
    expect(m.weeks.flat().every((c) => c.races.length === 0)).toBe(true);
  });
});

describe("dayRaces", () => {
  it("returns an empty list for missing input", () => {
    expect(dayRaces(undefined)).toEqual([]);
    expect(dayRaces([])).toEqual([]);
  });

  it("drops nameless races, trims names and nulls non-positive or non-finite distances", () => {
    const out = dayRaces([
      { name: "  ", distanceM: 5000, status: "planned" },
      { name: " Bieg A ", distanceM: 0, status: "finished" },
      { name: "Bieg B", distanceM: Number.NaN, status: "finished" },
      { name: "Bieg C", distanceM: -10, status: "dns" },
    ]);
    expect(out.map((r) => r.name)).toEqual(["Bieg A", "Bieg B", "Bieg C"]);
    expect(out.every((r) => r.distanceM === null)).toBe(true);
  });

  it("orders planned first, then longer distance, then name", () => {
    const out = dayRaces([
      { name: "Zeta", distanceM: 10000, status: "finished" },
      { name: "Beta", distanceM: 5000, status: "planned" },
      { name: "Alfa", distanceM: 21097, status: "planned" },
      { name: "Ącki", distanceM: 10000, status: "dnf" },
    ]);
    expect(out.map((r) => r.name)).toEqual(["Alfa", "Beta", "Ącki", "Zeta"]);
  });
});

describe("dayCompleteness", () => {
  const day = (over: Partial<Parameters<typeof dayCompleteness>[0]> = {}) => ({ logged: true, open: false, mealCount: 1, ratio: 0.3, ...over });

  it("empty when nothing is logged", () => {
    expect(dayCompleteness(day({ logged: false }))).toBe("empty");
  });

  it("partial below the ratio threshold with few meals, boundary stays likely", () => {
    expect(dayCompleteness(day({ ratio: PARTIAL_DAY_MAX_RATIO - 0.01 }))).toBe("partial");
    expect(dayCompleteness(day({ ratio: PARTIAL_DAY_MAX_RATIO }))).toBe("likely");
  });

  it("many meals, no target or an open day are never flagged", () => {
    expect(dayCompleteness(day({ mealCount: PARTIAL_DAY_MAX_MEALS }))).toBe("partial");
    expect(dayCompleteness(day({ mealCount: PARTIAL_DAY_MAX_MEALS + 1 }))).toBe("likely");
    expect(dayCompleteness(day({ ratio: null }))).toBe("likely");
    expect(dayCompleteness(day({ open: true }))).toBe("likely");
  });

  it("is on the cells and counted in the month and week summaries (empty week: zero)", () => {
    const facts = new Map<string, NutritionDayFacts>([
      ["2026-12-01", { eatenKcal: 500, mealCount: 1, targetKcal: 2000 }],
      ["2026-12-02", { eatenKcal: 2000, mealCount: 3, targetKcal: 2000 }],
      ["2026-12-03", { eatenKcal: 400, mealCount: 4, targetKcal: 2000 }],
    ]);
    const m = nutritionCalendarMonth("2026-12-01", facts, "2026-12-20");
    const cell = (d: string) => m.weeks.flat().find((c) => c.date === d);
    expect(cell("2026-12-01")?.completeness).toBe("partial");
    expect(cell("2026-12-02")?.completeness).toBe("likely");
    expect(cell("2026-12-03")?.completeness).toBe("likely");
    expect(cell("2026-12-04")?.completeness).toBe("empty");
    expect(m.summary.partialDays).toBe(1);
    expect(calendarWeekSummary(calendarWeekOf(m, "2026-12-01") ?? []).partialDays).toBe(1);
    expect(nutritionCalendarMonth("2026-12-01", new Map(), null).summary.partialDays).toBe(0);
  });
});

describe("raceWeekCarbs", () => {
  const race = (date: string, distanceM: number | null, extra: Partial<{ name: string; status: "planned" | "finished" | "dns" | "dnf" }> = {}) => ({ date, name: "Test Run", distanceM, status: "planned" as const, ...extra });

  it("returns nothing without a saved race", () => {
    expect(raceWeekCarbs("2026-12-10", [], 70)).toBeNull();
  });

  it("marks the day before a marathon with the loading range of the reference weight, rounded to 10 g", () => {
    expect(raceWeekCarbs("2026-12-12", [race("2026-12-13", 42_195)], 70)).toEqual({ daysBefore: 1, carbsRangeG: { min: 560, max: 700 }, raceName: "Test Run" });
    expect(raceWeekCarbs("2026-12-12", [race("2026-12-13", 42_195)], 72.5)?.carbsRangeG).toEqual({ min: 580, max: 730 });
  });

  it("covers three days before a half marathon, but not four days or the race day itself", () => {
    const races = [race("2026-12-13", 21_097)];
    expect(raceWeekCarbs("2026-12-10", races, 60)?.daysBefore).toBe(3);
    expect(raceWeekCarbs("2026-12-09", races, 60)).toBeNull();
    expect(raceWeekCarbs("2026-12-13", races, 60)).toBeNull();
    expect(raceWeekCarbs("2026-12-14", races, 60)).toBeNull();
  });

  it("gives no marker for a 10 km race, an unknown distance or a race that is not planned", () => {
    expect(raceWeekCarbs("2026-12-12", [race("2026-12-13", 10_000)], 70)).toBeNull();
    expect(raceWeekCarbs("2026-12-12", [race("2026-12-13", null)], 70)).toBeNull();
    expect(raceWeekCarbs("2026-12-12", [race("2026-12-13", 42_195, { status: "dns" })], 70)).toBeNull();
  });

  it("needs a known body weight", () => {
    expect(raceWeekCarbs("2026-12-12", [race("2026-12-13", 42_195)], null)).toBeNull();
    expect(raceWeekCarbs("2026-12-12", [race("2026-12-13", 42_195)], 0)).toBeNull();
  });

  it("uses the nearest of two races", () => {
    const r = raceWeekCarbs("2026-12-11", [race("2026-12-14", 21_097, { name: "Later" }), race("2026-12-12", 42_195, { name: "Sooner" })], 70);
    expect(r).toMatchObject({ daysBefore: 1, raceName: "Sooner" });
  });
});

describe("nutritionCalendarMonth race-week marker", () => {
  const marker = { daysBefore: 2, carbsRangeG: { min: 560, max: 700 }, raceName: "Test Run" };

  it("passes the marker to the cell", () => {
    const m = nutritionCalendarMonth("2026-12-15", new Map([["2026-12-11", { eatenKcal: 0, mealCount: 0, targetKcal: 2500, raceWeekCarbs: marker }]]), "2026-12-09");
    const cell = m.weeks.flat().find((c) => c.date === "2026-12-11")!;
    expect(cell.raceWeekCarbs).toEqual(marker);
    expect(m.weeks.flat().find((c) => c.date === "2026-12-12")!.raceWeekCarbs).toBeNull();
  });

  it("does not double-mark a logged key day", () => {
    const m = nutritionCalendarMonth("2026-12-15", new Map([["2026-12-11", f(2400, 2500, { keyDayCarbs: "low", raceWeekCarbs: marker })]]), "2026-12-20");
    const cell = m.weeks.flat().find((c) => c.date === "2026-12-11")!;
    expect(cell.keyDayCarbs).toBe("low");
    expect(cell.raceWeekCarbs).toBeNull();
  });
});

describe("daySessionMarks", () => {
  const today = "2026-12-10";
  it("gives one mark per kind, run first, and done wins over planned", () => {
    expect(
      daySessionMarks(
        "2026-12-09",
        [
          { kind: "strength", planned: true, done: false },
          { kind: "run", planned: true, done: false },
          { kind: "run", planned: false, done: true },
        ],
        today,
      ),
    ).toEqual([
      { kind: "run", state: "done" },
      { kind: "strength", state: "missed" },
    ]);
  });
  it("is planned today and later, and nothing without a session", () => {
    expect(daySessionMarks(today, [{ kind: "run", planned: true, done: false }], today)).toEqual([{ kind: "run", state: "planned" }]);
    expect(daySessionMarks(today, [], today)).toEqual([]);
    expect(daySessionMarks(today, undefined, today)).toEqual([]);
  });
  it("lands on the cell only when the day has training", () => {
    const month = nutritionCalendarMonth("2026-12-01", new Map([["2026-12-09", { eatenKcal: 0, mealCount: 0, targetKcal: null, trained: true, sessions: [{ kind: "strength" as const, planned: false, done: true }] }]]), today);
    const cell = (d: string) => month.weeks.flat().find((c) => c.date === d)!;
    expect(cell("2026-12-09").sessions).toEqual([{ kind: "strength", state: "done" }]);
    expect(cell("2026-12-08")).not.toHaveProperty("sessions");
  });
});
