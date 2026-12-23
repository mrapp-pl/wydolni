import { describe, expect, it } from "vitest";
import type { WeekDelta } from "./week-deltas";
import { type ObservationRule, trendsLoggedDays, weekObservations } from "./week-observations";
import { deltasNotSaid, weekNoteKind } from "./week-report";

const o = (rule: ObservationRule) => ({ rule, messageKey: `weekObs.${rule}`, params: {} });
const d = (key: WeekDelta["key"]): WeekDelta => ({ key, current: 1, previous: 2, diff: -1, pct: null });
const ALL = [d("kcal"), d("runKm"), d("sleepHours"), d("weightKg")];

describe("weekNoteKind", () => {
  it.each([
    [[o("VOLUME_UP")], 5, "list"],
    [[], 3, "quiet"],
    [[], 2, "thin"],
    [[], 0, "thin"],
  ] as const)("%j with %i logged days -> %s", (observations, logged, kind) => {
    expect(weekNoteKind(observations, logged)).toBe(kind);
  });

  it("an ordinary week with enough entries is quiet, not 'too little data'", () => {
    const input = { loggedDays: 4, volume: { km: 20, prevKm: 21 }, runDays: 2 };
    expect(weekNoteKind(weekObservations(input), input.loggedDays)).toBe("quiet");
  });
});

describe("deltasNotSaid", () => {
  it.each([
    [["VOLUME_DOWN"], ["kcal", "sleepHours", "weightKg"]],
    [["SLEEP_SHORT", "WEIGHT_CHANGE"], ["kcal", "runKm"]],
    [["LOAD_STEADY", "CONSISTENT"], ["kcal", "runKm", "sleepHours", "weightKg"]],
    [[], ["kcal", "runKm", "sleepHours", "weightKg"]],
  ] as [ObservationRule[], string[]][])("%j leaves %j", (rules, keys) => {
    expect(deltasNotSaid(ALL, rules.map(o)).map((x) => x.key)).toEqual(keys);
  });
});

describe("trendsLoggedDays", () => {
  const row = (day: string, sleepHours: number | null) => ({ day, weightKg: null, intakeKcal: null, steps: null, sleepHours, rhr: null, hrv: null, mood: null, energy: null });
  it("counts each day of the last 7 once, by an entry or a run", () => {
    const days = [row("2026-12-10", 7), row("2026-12-15", 7), row("2026-12-16", null), row("2026-12-17", 7.5)];
    expect(trendsLoggedDays({ days, runs: [{ date: "2026-12-17" }, { date: "2026-12-14" }], today: "2026-12-17" })).toBe(3);
  });
});
