import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import type { EnergyDay } from "./adaptive-tdee";
import { intakeVsWeight } from "./intake-weight";

const TODAY = "2026-12-07";
/** `n` completed days ending yesterday, oldest first */
const lastDays = (n: number) => Array.from({ length: n }, (_, i) => addDays(TODAY, -(n - i)));

const intakeDays = (n: number, kcal: number): EnergyDay[] => lastDays(n).map((day) => ({ day, intakeKcal: kcal }));
const weighIns = (kgPerWeek: number, start = 80): EnergyDay[] =>
  lastDays(14)
    .filter((_, i) => i % 3 === 0 || i === 13)
    .map((day) => ({ day, weightKg: start + (kgPerWeek / 7) * (14 - 1 - lastDays(14).indexOf(day)) * -1 + kgPerWeek }));

const merge = (a: EnergyDay[], b: EnergyDay[]): EnergyDay[] => {
  const m = new Map<string, EnergyDay>();
  for (const d of [...a, ...b]) m.set(d.day, { ...m.get(d.day), ...d });
  return [...m.values()];
};

describe("intakeVsWeight", () => {
  it("hides without an estimated need", () => {
    expect(intakeVsWeight(merge(intakeDays(7, 2500), weighIns(0)), TODAY, null)).toEqual({ show: false, reason: "no-tdee" });
    expect(intakeVsWeight([], TODAY, 0)).toEqual({ show: false, reason: "no-tdee" });
  });

  it("hides with fewer than 4 logged days", () => {
    const r = intakeVsWeight(merge(intakeDays(3, 2500), weighIns(0)), TODAY, 2500);
    expect(r).toEqual({ show: false, reason: "few-logged-days" });
  });

  it("does not count today as a logged day", () => {
    const days = merge(intakeDays(3, 2500), [{ day: TODAY, intakeKcal: 2500 }, ...weighIns(0)]);
    expect(intakeVsWeight(days, TODAY, 2500)).toEqual({ show: false, reason: "few-logged-days" });
  });

  it("hides with fewer than 3 weigh-ins (or none)", () => {
    expect(intakeVsWeight(intakeDays(7, 2500), TODAY, 2500)).toEqual({ show: false, reason: "few-weigh-ins" });
    const two = merge(intakeDays(7, 2500), [
      { day: addDays(TODAY, -14), weightKg: 80 },
      { day: addDays(TODAY, -1), weightKg: 80 },
    ]);
    expect(intakeVsWeight(two, TODAY, 2500)).toEqual({ show: false, reason: "few-weigh-ins" });
  });

  it("hides when weigh-ins are bunched into a few days", () => {
    const bunched = merge(intakeDays(7, 2500), [
      { day: addDays(TODAY, -3), weightKg: 80 },
      { day: addDays(TODAY, -2), weightKg: 80.1 },
      { day: addDays(TODAY, -1), weightKg: 80 },
    ]);
    expect(intakeVsWeight(bunched, TODAY, 2500)).toEqual({ show: false, reason: "short-weight-span" });
  });

  it("reports intake above need with a flat trend", () => {
    const r = intakeVsWeight(merge(intakeDays(7, 2650), weighIns(0)), TODAY, 2500);
    expect(r).toMatchObject({ show: true, intake: "above", trend: "flat", gapKcal: 150, loggedDays: 7, partialLogging: false, consistent: false });
  });

  it("reports intake near need with a flat trend as consistent", () => {
    const r = intakeVsWeight(merge(intakeDays(7, 2550), weighIns(0)), TODAY, 2500);
    expect(r).toMatchObject({ show: true, intake: "near", trend: "flat", consistent: true });
  });

  it("reports a deficit with a falling trend as consistent", () => {
    const r = intakeVsWeight(merge(intakeDays(7, 2000), weighIns(-0.5)), TODAY, 2500);
    expect(r).toMatchObject({ show: true, intake: "below", trend: "down", gapKcal: -500, consistent: true });
    if (r.show) expect(r.trendKgPerWeek).toBeLessThan(-0.4);
  });

  it("flags partial logging when fewer than 6 of 7 days are logged and ignores unlogged days", () => {
    const r = intakeVsWeight(merge(intakeDays(4, 2500).map((d, i) => ({ ...d, day: addDays(TODAY, -(i + 1)) })), weighIns(0)), TODAY, 2500);
    expect(r).toMatchObject({ show: true, loggedDays: 4, avgIntakeKcal: 2500, partialLogging: true });
  });

  it("ignores zero-kcal and out-of-window entries", () => {
    const days = merge(intakeDays(7, 2500), [
      { day: addDays(TODAY, -2), intakeKcal: 0 },
      { day: addDays(TODAY, -30), intakeKcal: 9000 },
      ...weighIns(0),
    ]);
    const r = intakeVsWeight(days, TODAY, 2500);
    expect(r).toMatchObject({ show: true, loggedDays: 6, avgIntakeKcal: 2500 });
  });
});
