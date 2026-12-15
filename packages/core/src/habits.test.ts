import { describe, expect, it } from "vitest";
import { habitStreak, isHabitDone, stepsWeekView } from "./habits";

describe("isHabitDone", () => {
  it("kroki zaliczają się same po osiągnięciu celu", () => {
    expect(isHabitDone({ kind: "steps", target: 8000, checked: false, steps: 8500 })).toBe(true);
    expect(isHabitDone({ kind: "steps", target: 8000, checked: false, steps: 7999 })).toBe(false);
    expect(isHabitDone({ kind: "steps", checked: false, steps: 8000 })).toBe(true);
  });
  it("pozostałe tylko ręcznie", () => {
    expect(isHabitDone({ kind: "water", target: 2, checked: false })).toBe(false);
    expect(isHabitDone({ kind: "stretching", checked: true })).toBe(true);
  });
});

describe("habitStreak", () => {
  const today = "2026-11-02";
  it("seria do dziś", () => {
    expect(habitStreak(["2026-10-31", "2026-11-01", "2026-11-02"], today)).toEqual({ current: 3, best: 3, last7: 3, doneToday: true });
  });
  it("dziś jeszcze niezaliczone — seria liczona do wczoraj", () => {
    expect(habitStreak(["2026-10-31", "2026-11-01"], today)).toMatchObject({ current: 2, doneToday: false });
  });
  it("przerwa przerywa serię; najlepsza zostaje", () => {
    const s = habitStreak(["2026-10-20", "2026-10-21", "2026-10-22", "2026-10-23", "2026-10-30", "2026-11-02"], today);
    expect(s).toEqual({ current: 1, best: 4, last7: 2, doneToday: true });
  });
  it("przez przełom miesiąca i bez przyszłych dni", () => {
    expect(habitStreak(["2026-10-30", "2026-10-31", "2026-11-01", "2026-11-03"], "2026-11-01").current).toBe(3);
  });
  it("brak wpisów", () => {
    expect(habitStreak([], today)).toEqual({ current: 0, best: 0, last7: 0, doneToday: false });
  });
});

describe("stepsWeekView", () => {
  const rows = [
    { day: "2026-12-08", steps: 10000 },
    { day: "2026-12-06", steps: 4000 },
    { day: "2026-12-05", steps: 0 },
  ];
  it("gives seven columns ending today, null for missing days, zero kept as a record", () => {
    const v = stepsWeekView(rows, "2026-12-08", 8000);
    expect(v.columns.map((c) => c.day)[0]).toBe("2026-12-02");
    expect(v.columns).toHaveLength(7);
    expect(v.columns.find((c) => c.day === "2026-12-07")?.fraction).toBeNull();
    expect(v.columns.find((c) => c.day === "2026-12-05")?.fraction).toBe(0);
  });
  it("averages logged days only and scales to the larger of goal and best day", () => {
    const v = stepsWeekView(rows, "2026-12-08", 8000);
    expect(v.average).toBeCloseTo(14000 / 3);
    expect(v.targetFraction).toBeCloseTo(0.8);
    expect(v.columns[6]?.fraction).toBe(1);
  });
  it("has no average and no goal line when there is no data or goal", () => {
    const v = stepsWeekView([], "2026-12-08", null);
    expect(v.average).toBeNull();
    expect(v.targetFraction).toBeNull();
    expect(v.columns.every((c) => c.fraction === null)).toBe(true);
  });
});
