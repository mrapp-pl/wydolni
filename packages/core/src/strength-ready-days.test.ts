import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isoWeekday } from "./calendar";
import type { AdaptDay } from "./plan-adapt";
import type { StrengthExerciseLog, StrengthPrescription } from "./strength";
import type { StrengthSessionWithItems } from "./strength-adapt";
import { DEFAULT_READY_WEEKDAYS, placeReadySessions, runningStrengthPlan, scheduleReadyPlan, weekdaysFit, type ReadyDaysInput } from "./strength-ready-days";
import { readyPlan } from "./strength-ready-plans";

// 2027-01-04 is a Monday.
const MON = "2027-01-04";
const Q = "V1", E = "E1", L = "D1";
const run = (date: string, unit: string | null, patch: Partial<AdaptDay> = {}): AdaptDay => ({ id: date, date, unit, distanceKm: 8, durationS: 0, kind: "run", status: "planned", ...patch });
/** A week of units from Monday; null = no running. */
const week = (units: ReadonlyArray<string | null>, n = 0) => units.flatMap((u, i) => (u ? [run(addDays(MON, n * 7 + i), u)] : []));
const place = (patch: Partial<ReadyDaysInput>) => placeReadySessions({ start: MON, weeks: 1, runs: [], weekdays: null, ...patch });
const dates = (patch: Partial<ReadyDaysInput>) => place(patch).days.map((d) => d.date);

describe("placeReadySessions without a running plan", () => {
  it("uses Monday and Thursday every week", () => {
    const { days, skipped } = place({ weeks: 2 });
    expect(days.map((d) => isoWeekday(d.date))).toEqual([...DEFAULT_READY_WEEKDAYS, ...DEFAULT_READY_WEEKDAYS]);
    expect(days.map((d) => `${d.week}${d.label}`)).toEqual(["1A", "1B", "2A", "2B"]);
    expect(days.every((d) => d.reason === "chosenDay" && !d.lighter)).toBe(true);
    expect(skipped).toEqual([]);
  });
  it("uses the days the user picked, also when the plan starts in the middle of a week", () => {
    expect(place({ weekdays: [2, 6] }).days.map((d) => isoWeekday(d.date))).toEqual([2, 6]);
    expect(dates({ start: "2027-01-07", weekdays: [2, 6] })).toEqual(["2027-01-09", "2027-01-12"]);
  });
});

describe("placeReadySessions next to a running plan", () => {
  it("puts strength after the quality runs, never the day before one or before the long run", () => {
    const { days } = place({ runs: week([E, Q, E, Q, E, null, L]) });
    expect(days.map((d) => [d.date, d.reason])).toEqual([["2027-01-05", "afterHard"], ["2027-01-07", "afterHard"]]);
  });
  it("takes an easy day next to a single quality run", () => {
    const { days } = place({ runs: week([null, Q, E, null, E, null, L]) });
    expect(days.map((d) => [d.date, d.reason])).toEqual([["2027-01-05", "afterHard"], ["2027-01-08", "easyDay"]]);
  });
  it("uses a day without running only when nothing else is left", () => {
    const { days } = place({ runs: week([null, null, E, null, null, null, L]) });
    expect(days.map((d) => d.reason).sort()).toEqual(["easyDay", "restDay"]);
  });
  it("does not count skipped runs", () => {
    const runs = week([E, Q, E, Q, E, null, L]).map((r) => (r.unit === Q ? { ...r, status: "skipped" as const } : r));
    expect(place({ runs }).days.map((d) => d.reason)).toEqual(["easyDay", "easyDay"]);
  });
  it("keeps the user's days, but moves one that breaks a rule and says so", () => {
    const { days } = place({ runs: week([E, Q, E, Q, E, null, L]), weekdays: [1, 5] });
    expect(days.map((d) => [d.date, d.reason])).toEqual([["2027-01-05", "movedDay"], ["2027-01-08", "easyDay"]]);
  });
  it("respects a picked day without running", () => {
    expect(place({ runs: week([null, Q, null, null, E, null, L]), weekdays: [2, 4] }).days.map((d) => d.reason)).toEqual(["afterHard", "chosenDay"]);
  });
  it("weeks after the end of the running plan use the usual days and are not called rest days", () => {
    const { days } = place({ weeks: 2, runs: week([E, Q, E, Q, E, null, L]) });
    expect(days.slice(2).map((d) => d.reason)).toEqual(["chosenDay", "chosenDay"]);
  });
  it("keeps away from another strength plan", () => {
    expect(dates({ taken: ["2027-01-04", "2027-01-07"] }).some((d) => ["2027-01-04", "2027-01-07"].includes(d))).toBe(false);
  });
});

describe("placeReadySessions around races", () => {
  const RACE = "2027-01-17"; // Sunday of the second week
  it("nothing in the last three days before a main race, on it and the day after; lighter before", () => {
    const { days, skipped } = place({ weeks: 3, races: [{ date: RACE, minor: false }] });
    for (const d of days) {
      const left = daysBetween(d.date, RACE);
      expect(left > 3 || left < -1).toBe(true);
      expect(d.lighter).toBe(left > 3 && left <= 7);
    }
    expect(days.some((d) => d.lighter)).toBe(true);
    expect(skipped.every((s) => s.why === "race")).toBe(true);
  });
  it("a week with room for one session keeps session A and says why the other is missing", () => {
    const { days, skipped } = place({ races: [{ date: "2027-01-09", minor: false }] });
    expect(days.map((d) => d.label)).toEqual(["A"]);
    expect(skipped).toEqual([{ week: 1, label: "B", why: "race" }]);
  });
  it("a race of the running plan counts as a main one; a minor race only blocks its day, the day before and after", () => {
    expect(dates({ runs: [run("2027-01-08", null, { kind: "race" })] }).every((d) => d < "2027-01-05" || d > "2027-01-09")).toBe(true);
    const { days, skipped } = place({ races: [{ date: "2027-01-08", minor: true }] });
    expect(skipped).toEqual([]);
    expect(days.every((d) => !d.lighter && !["2027-01-07", "2027-01-08", "2027-01-09"].includes(d.date))).toBe(true);
  });
});

describe("placeReadySessions, any running plan", () => {
  // Small seeded generator: many random plans, the same on every run.
  let seed = 7;
  const next = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  const units = [null, null, E, E, E, Q, L];
  it("never breaks a hard rule", () => {
    for (let i = 0; i < 400; i++) {
      const start = addDays(MON, next(7));
      const runs = Array.from({ length: 63 }, (_, d) => ({ day: addDays(MON, d), unit: units[next(units.length)]! })).flatMap(({ day, unit }) => (unit ? [run(day, unit)] : []));
      const races = [{ date: addDays(MON, 20 + next(30)), minor: next(2) === 0 }];
      const weekdays = ([null, [1, 4], [3, 6]] as const)[next(3)]!;
      const { days, skipped } = place({ start, weeks: 8, runs, races, weekdays });
      expect(days.length + skipped.length).toBe(16);
      const hard = new Map(runs.map((r) => [r.date, r.unit]));
      for (const [n, d] of days.entries()) {
        const tomorrow = hard.get(addDays(d.date, 1));
        expect(tomorrow === Q || tomorrow === L).toBe(false);
        expect(hard.get(d.date)).not.toBe(L);
        const left = daysBetween(d.date, races[0]!.date);
        expect(left >= -1 && left <= (races[0]!.minor ? 1 : 3)).toBe(false);
        if (n > 0) expect(daysBetween(days[n - 1]!.date, d.date)).toBeGreaterThanOrEqual(2);
        const inWeek = daysBetween(start, d.date) - (d.week - 1) * 7;
        expect(inWeek >= 0 && inWeek < 7).toBe(true);
      }
    }
  });
});

describe("weekdaysFit", () => {
  it("needs two days in between, also over Sunday", () => {
    expect(weekdaysFit(1, 4)).toBe(true);
    expect(weekdaysFit(1, 3)).toBe(true);
    expect(weekdaysFit(3, 4)).toBe(false);
    expect(weekdaysFit(1, 7)).toBe(false);
    expect(weekdaysFit(2, 2)).toBe(false);
  });
});

describe("scheduleReadyPlan", () => {
  it("joins days with sessions and lightens the ones before a race", () => {
    const plan = readyPlan("season");
    const { days } = place({ weeks: 4, races: [{ date: "2027-01-31", minor: false }] });
    const out = scheduleReadyPlan(plan, days);
    expect(out).toHaveLength(days.length);
    const light = out.find((s) => s.lighter)!;
    expect(light.rows.some((r) => r.pattern === "jump")).toBe(false);
    expect(out[0]!.rows).toEqual(plan.sessions[0]!.rows);
  });
});

describe("existing plans", () => {
  const rx = { id: "p", sessionId: "s", position: 1, exercise: "Przysiad", catalogKey: null, repsText: "5", sets: 1, rir: "", tempo: "", restText: "", loadText: "", coachComment: "", videoUrl: "", optional: false } satisfies StrengthPrescription;
  const log = { id: "l", prescriptionId: "p", athleteId: "a", status: "done", substitute: "", athleteNote: "", coachReply: "", loggedAt: "", sets: [] } satisfies StrengthExerciseLog;
  const session = (plannedOn: string | null, done = false): StrengthSessionWithItems => ({
    session: { id: `${plannedOn}`, programId: "x", week: 1, label: "A", position: 1, plannedOn },
    items: [{ prescription: rx, log: done ? log : null }],
  });
  it("a plan runs while an unfinished session is ahead or has no date", () => {
    expect(runningStrengthPlan([session("2027-01-06"), session("2027-01-09")], MON)).toEqual({ running: true, lastDay: "2027-01-09", days: ["2027-01-06", "2027-01-09"] });
    expect(runningStrengthPlan([session(null), session("2027-01-09")], MON)).toMatchObject({ running: true, lastDay: null });
    expect(runningStrengthPlan([session("2027-01-01"), session("2027-01-06", true), session(null, true)], MON)).toEqual({ running: false, lastDay: null, days: [] });
    expect(runningStrengthPlan([], MON).running).toBe(false);
  });
});
