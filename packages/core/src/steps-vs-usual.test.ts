import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import type { TrendDay } from "./trends";
import { observationTextParams, stepsVsUsual, trendsObservations, weekObservations } from "./week-observations";

const today = "2026-12-15";
/** `n` days of the 7-day window (yesterday backwards — today is still open) and of the 28-day baseline before it. */
const week = (n: number, steps: number) => Array.from({ length: n }, (_, i) => ({ day: addDays(today, -1 - i), steps }));
const base = (n: number, steps: number) => Array.from({ length: n }, (_, i) => ({ day: addDays(today, -8 - i), steps }));

describe("stepsVsUsual (#2146)", () => {
  it("thin data → null (fewer than 5 days in the week or 14 in the baseline)", () => {
    expect(stepsVsUsual([...week(4, 4000), ...base(28, 8000)], today)).toBeNull();
    expect(stepsVsUsual([...week(7, 4000), ...base(13, 8000)], today)).toBeNull();
    expect(stepsVsUsual([], today)).toBeNull();
  });

  it("±24 % → null; −30 % → down; +25 % → up", () => {
    expect(stepsVsUsual([...week(7, 6080), ...base(20, 8000)], today)).toBeNull(); // −24 %
    expect(stepsVsUsual([...week(7, 9920), ...base(20, 8000)], today)).toBeNull(); // +24 %
    expect(stepsVsUsual([...week(7, 5600), ...base(20, 8000)], today)).toEqual({ avg: 5600, usual: 8000, pct: -30 });
    expect(stepsVsUsual([...week(5, 10000), ...base(14, 8000)], today)).toEqual({ avg: 10000, usual: 8000, pct: 25 });
  });

  it("missing days do not count as zero; null and invalid values are skipped", () => {
    // 5 logged days at 8 000 and two empty days: average stays 8 000 (no drop).
    const days = [...week(5, 8000), { day: addDays(today, -6), steps: null }, { day: addDays(today, -7), steps: Number.NaN }, ...base(20, 8000)];
    expect(stepsVsUsual(days, today)).toBeNull();
  });

  it("today's unfinished count is left out (review on #2158)", () => {
    // Morning: today 500 steps, five finished days at 6 500, usual 8 000 → −19 %, no note (with today it would be −34 %).
    const days = [{ day: today, steps: 500 }, ...week(5, 6500), ...base(20, 8000)];
    expect(stepsVsUsual(days, today)).toBeNull();
  });

  it("days outside both windows are ignored", () => {
    const old = Array.from({ length: 30 }, (_, i) => ({ day: addDays(today, -40 - i), steps: 20000 }));
    expect(stepsVsUsual([...week(7, 5600), ...base(20, 8000), ...old], today)?.usual).toBe(8000);
  });
});

describe("STEPS_DOWN / STEPS_UP observations", () => {
  it("adds one neutral line with the absolute percentage", () => {
    const obs = weekObservations({ loggedDays: 7, steps: { avg: 5200, usual: 8000, pct: -35 } });
    expect(obs).toEqual([{ rule: "STEPS_DOWN", messageKey: "weekObs.STEPS_DOWN", params: { avg: 5200, usual: 8000, pct: 35 } }]);
    expect(weekObservations({ loggedDays: 7, steps: { avg: 11000, usual: 8000, pct: 38 } })[0]?.rule).toBe("STEPS_UP");
  });

  it("ranks after the running-volume notes", () => {
    const obs = weekObservations({ loggedDays: 7, volume: { km: 40, prevKm: 20 }, steps: { avg: 5200, usual: 8000, pct: -35 } });
    expect(obs.map((o) => o.rule)).toEqual(["VOLUME_UP", "STEPS_DOWN"]);
  });

  it("is wired through trendsObservations from the steps in the trend days", () => {
    const blank = { weightKg: null, intakeKcal: null, sleepHours: null, rhr: null, hrv: null, mood: null, energy: null };
    const days: TrendDay[] = [...week(7, 5200), ...base(20, 8000)].map((d) => ({ ...blank, day: d.day, steps: d.steps }) as TrendDay);
    expect(trendsObservations({ days, runs: [], today }).map((o) => o.rule)).toContain("STEPS_DOWN");
  });
});

describe("observationTextParams", () => {
  it("groups thousands with a non-breaking space and leaves small numbers and decimals alone", () => {
    expect(observationTextParams({ avg: 5200, usual: 12000, pct: 35, km: 12.5 })).toEqual({ avg: "5 200", usual: "12 000", pct: 35, km: 12.5 });
  });
});
