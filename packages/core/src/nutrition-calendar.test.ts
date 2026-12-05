import { describe, expect, it } from "vitest";
import { nutritionCalendarMonth, type NutritionDayFacts } from "./nutrition-calendar";

const f = (eatenKcal: number, targetKcal: number | null, extra: Partial<NutritionDayFacts> = {}): NutritionDayFacts => ({ eatenKcal, mealCount: 3, targetKcal, ...extra });

describe("nutritionCalendarMonth", () => {
  it("builds Monday-first full weeks and flags days outside the month", () => {
    const m = nutritionCalendarMonth("2026-12-15", new Map());
    expect(m.month).toBe("2026-12-01");
    expect(m.weeks[0]![0]!.date).toBe("2026-11-30");
    expect(m.weeks[0]![0]!.inMonth).toBe(false);
    expect(m.weeks[0]![1]!.inMonth).toBe(true);
    expect(m.weeks.every((w) => w.length === 7)).toBe(true);
    expect(m.summary).toEqual({ loggedDays: 0, onTargetDays: 0, averageKcal: null });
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
    expect(m.summary).toEqual({ loggedDays: 3, onTargetDays: 1, averageKcal: 2033 });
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
