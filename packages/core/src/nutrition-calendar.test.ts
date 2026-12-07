import { describe, expect, it } from "vitest";
import { isOpenDay } from "./local-day";
import { calendarGridMove, dayRaces, keyDayCarbsStatus, calendarWeekOf, calendarWeekSummary, kcalBarFraction, nutritionCalendarMonth, trainingMarker, type NutritionDayFacts } from "./nutrition-calendar";

const f = (eatenKcal: number, targetKcal: number | null, extra: Partial<NutritionDayFacts> = {}): NutritionDayFacts => ({ eatenKcal, mealCount: 3, targetKcal, ...extra });

describe("nutritionCalendarMonth", () => {
  it("builds Monday-first full weeks and flags days outside the month", () => {
    const m = nutritionCalendarMonth("2026-12-15", new Map());
    expect(m.month).toBe("2026-12-01");
    expect(m.weeks[0]![0]!.date).toBe("2026-11-30");
    expect(m.weeks[0]![0]!.inMonth).toBe(false);
    expect(m.weeks[0]![1]!.inMonth).toBe(true);
    expect(m.weeks.every((w) => w.length === 7)).toBe(true);
    expect(m.summary).toEqual({ loggedDays: 0, onTargetDays: 0, averageKcal: null, keyDays: { met: 0, total: 0 } });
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
    expect(m.summary).toEqual({ loggedDays: 3, onTargetDays: 1, averageKcal: 2033, keyDays: { met: 0, total: 0 } });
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
    expect(m.summary).toEqual({ loggedDays: 3, onTargetDays: 2, averageKcal: 2050, keyDays: { met: 0, total: 0 } });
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
    expect(calendarWeekSummary(calendarWeekOf(m, "2026-12-16")!)).toEqual({ loggedDays: 0, onTargetDays: 0, averageKcal: null, plannedSessions: 0 });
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

describe("key day carbs", () => {
  const today = "2026-06-20";
  const month = (extra: Record<string, NutritionDayFacts>) => nutritionCalendarMonth("2026-06-10", new Map(Object.entries(extra)), today);
  const cellOf = (m: ReturnType<typeof month>, date: string) => m.weeks.flat().find((c) => c.date === date)!;

  it("shows met / low on closed key days and counts them in the month summary", () => {
    const m = month({
      "2026-06-10": f(2500, 2600, { keyDayCarbs: "met" }),
      "2026-06-12": f(1800, 2600, { keyDayCarbs: "low" }),
      "2026-06-14": f(2400, 2600, { keyDayCarbs: "met" }),
    });
    expect(cellOf(m, "2026-06-10").keyDayCarbs).toBe("met");
    expect(cellOf(m, "2026-06-12").keyDayCarbs).toBe("low");
    expect(m.summary.keyDays).toEqual({ met: 2, total: 3 });
  });

  it("shows nothing for today (open), non-key days and days without food", () => {
    const m = month({
      [today]: f(1000, 2600, { keyDayCarbs: "low" }),
      "2026-06-11": f(2000, 2600),
      "2026-06-12": { eatenKcal: 0, mealCount: 0, targetKcal: 2600, keyDayCarbs: "low" },
    });
    expect(cellOf(m, today).keyDayCarbs).toBeNull();
    expect(cellOf(m, "2026-06-11").keyDayCarbs).toBeNull();
    expect(cellOf(m, "2026-06-12").keyDayCarbs).toBeNull();
    expect(m.summary.keyDays).toEqual({ met: 0, total: 0 });
  });

  it("does not count key days from neighbouring months in the summary", () => {
    const m = month({ "2026-07-01": f(2500, 2600, { keyDayCarbs: "met" }), "2026-06-02": f(2500, 2600, { keyDayCarbs: "met" }) });
    expect(cellOf(m, "2026-07-01").keyDayCarbs).toBe("met");
    expect(m.summary.keyDays).toEqual({ met: 1, total: 1 });
  });
});

describe("keyDayCarbsStatus", () => {
  it("uses the weekly fuel-check rule (80% of the lower bound is met)", () => {
    expect(keyDayCarbsStatus("2026-06-10", "long", { kcal: 2500, carbsG: 400 }, 500)).toBe("met");
    expect(keyDayCarbsStatus("2026-06-10", "long", { kcal: 2500, carbsG: 399 }, 500)).toBe("low");
    expect(keyDayCarbsStatus("2026-06-10", "race", { kcal: 2500, carbsG: null }, 500)).toBe("low");
  });
  it("returns null for non-key days, no food, or no target", () => {
    expect(keyDayCarbsStatus("2026-06-10", "easy", { kcal: 2500, carbsG: 600 }, 500)).toBeNull();
    expect(keyDayCarbsStatus("2026-06-10", null, { kcal: 2500, carbsG: 600 }, 500)).toBeNull();
    expect(keyDayCarbsStatus("2026-06-10", "quality", null, 500)).toBeNull();
    expect(keyDayCarbsStatus("2026-06-10", "quality", { kcal: 0, carbsG: 0 }, 500)).toBeNull();
    expect(keyDayCarbsStatus("2026-06-10", "quality", { kcal: 2500, carbsG: 600 }, null)).toBeNull();
  });
});
