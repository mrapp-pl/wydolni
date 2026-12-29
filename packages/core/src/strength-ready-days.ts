// Ready strength plans: on which days the two weekly sessions fall, next to the running plan if there is one.
// Not re-exported from the package index: import from "@wydolni/core/strength-ready-days".
//
// Never: the day before a quality run, a long run or a race; the long run's own day; a race day; three days before a
// main race and the day after any race; two sessions closer than two days apart. The days four to seven before a main
// race get a lighter session. Then the cheapest pair of days wins: after a quality run (hard days hard, easy days
// easy), an easy-run day, and a day without running only when nothing else is left. A minor race (priority C) counts
// as a quality run whose day stays free. Why hours matter: Doma, Deakin, Bentley 2017 (see ./strength-ready-plans).
import { addDays, daysBetween, isoWeekday, startOfWeek } from "./calendar";
import { isHard, isLongDay, isQualityDay, type AdaptDay } from "./plan-adapt";
import { sessionHasRecord, type StrengthSessionWithItems } from "./strength-adapt";
import { sessionProgress } from "./strength-session";
import { lighterReadyRows, type ReadyLabel, type ReadyPlan, type ReadyRow } from "./strength-ready-plans";

export const READY_DAY_RULES = {
  /** At least this many calendar days between two sessions (48 hours). */
  minGapDays: 2,
  /** No strength in the last days before a main race. */
  raceFreeDays: 3,
  /** A lighter session from this many days before a main race. */
  raceLighterDays: 7,
} as const;

/** ISO weekdays (1 = Monday) used where no running plan says otherwise. */
export const DEFAULT_READY_WEEKDAYS: readonly [number, number] = [1, 4];

/** Why this day; the sentence is `strength.ready.reasons.<code>`. */
export type ReadyDayReason = "afterHard" | "easyDay" | "restDay" | "chosenDay" | "movedDay";
/** Why a session has no day; the sentence is `strength.ready.skipped.<code>`. */
export type ReadySkipReason = "race" | "noRoom";

export interface ReadyRace {
  date: string;
  /** Minor races (priority C) are run in full training. */
  minor: boolean;
}

export interface ReadyDaysInput {
  /** First day of week 1; every plan week is seven days from here. */
  start: string;
  weeks: number;
  runs: readonly AdaptDay[];
  races?: readonly ReadyRace[];
  /** Days the user picked; null = choose for me. */
  weekdays: readonly [number, number] | null;
  /** Days that already hold a session of another strength plan. */
  taken?: readonly string[];
}

export interface ReadyDay {
  week: number;
  label: ReadyLabel;
  date: string;
  reason: ReadyDayReason;
  lighter: boolean;
}
export interface ReadySkip {
  week: number;
  label: ReadyLabel;
  why: ReadySkipReason;
}

const COST = { easy: 1, rest: 10, otherWeekday: 0.4, notChosen: 4, tightGap: 0.3, nextToOther: 20, sameAsOther: 30 } as const;

/** True when two weekdays (1–7) leave two days between sessions, also over the end of the week. */
export function weekdaysFit(a: number, b: number): boolean {
  const gap = Math.abs(a - b);
  return Math.min(gap, 7 - gap) >= READY_DAY_RULES.minGapDays;
}

interface Candidate {
  date: string;
  cost: number;
  reason: ReadyDayReason;
  lighter: boolean;
}

function dayRules(input: ReadyDaysInput) {
  const runs = input.runs.filter((r) => r.status !== "skipped");
  const listed = new Map((input.races ?? []).map((r) => [r.date, r.minor]));
  // A race of the running plan that is missing from the race list has no known priority: treated as a main one.
  for (const r of runs) if (r.kind === "race" && !listed.has(r.date)) listed.set(r.date, false);
  const races = [...listed].map(([date, minor]) => ({ date, minor }));
  const on = (pick: (r: AdaptDay) => boolean) => new Set(runs.filter(pick).map((r) => r.date));
  const runDays = on(() => true);
  const hard = new Set([...on(isHard), ...listed.keys()]);
  const long = on(isLongDay);
  const quality = on(isQualityDay);
  const runWeeks = new Set([...runDays].map(startOfWeek));
  const taken = new Set(input.taken ?? []);

  const nearRace = (date: string) =>
    races.some((r) => {
      const left = daysBetween(date, r.date);
      return left === 0 || left === -1 || (left > 0 && left <= (r.minor ? 1 : READY_DAY_RULES.raceFreeDays));
    });

  function candidate(date: string, usual: readonly number[]): Candidate | null {
    if (nearRace(date) || long.has(date) || hard.has(addDays(date, 1))) return null;
    const usualDay = usual.includes(isoWeekday(date));
    const known = runWeeks.has(startOfWeek(date));
    const runs = runDays.has(date);
    let cost = usualDay ? 0 : input.weekdays ? COST.notChosen : COST.otherWeekday;
    if (runs && !quality.has(date)) cost += COST.easy;
    // A day the user picked is their call, also when they do not run then.
    if (!runs && known && !(input.weekdays && usualDay)) cost += COST.rest;
    if (taken.has(date)) cost += COST.sameAsOther;
    else if (taken.has(addDays(date, -1)) || taken.has(addDays(date, 1))) cost += COST.nextToOther;
    const byRun: ReadyDayReason = quality.has(date) ? "afterHard" : runs ? "easyDay" : known ? "restDay" : usualDay ? "chosenDay" : "movedDay";
    const reason = !input.weekdays ? byRun : !usualDay ? "movedDay" : byRun === "restDay" ? "chosenDay" : byRun;
    const lighter = races.some((r) => {
      const left = daysBetween(date, r.date);
      return !r.minor && left > READY_DAY_RULES.raceFreeDays && left <= READY_DAY_RULES.raceLighterDays;
    });
    return { date, cost, reason, lighter };
  }
  return { candidate, nearRace };
}

/** Days for both sessions of every week. A week with room for only one keeps session A; what fell out is in `skipped`. */
export function placeReadySessions(input: ReadyDaysInput): { days: ReadyDay[]; skipped: ReadySkip[] } {
  const { candidate, nearRace } = dayRules(input);
  const days: ReadyDay[] = [];
  const skipped: ReadySkip[] = [];
  let last: string | null = null;
  let usual: readonly number[] = input.weekdays ?? DEFAULT_READY_WEEKDAYS;

  for (let week = 1; week <= input.weeks; week++) {
    const from = addDays(input.start, (week - 1) * 7);
    const dates = Array.from({ length: 7 }, (_, i) => addDays(from, i));
    const free = dates
      .filter((d) => last === null || daysBetween(last, d) >= READY_DAY_RULES.minGapDays)
      .flatMap((d) => candidate(d, usual) ?? []);

    let best: { picked: Candidate[]; cost: number } | null = null;
    for (const [i, a] of free.entries()) {
      for (const b of free.slice(i + 1)) {
        const gap = daysBetween(a.date, b.date);
        if (gap < READY_DAY_RULES.minGapDays) continue;
        const cost = a.cost + b.cost + (gap === READY_DAY_RULES.minGapDays ? COST.tightGap : 0);
        if (best === null || cost < best.cost) best = { picked: [a, b], cost };
      }
    }
    const single = [...free].sort((a, b) => a.cost - b.cost || a.date.localeCompare(b.date))[0];
    const picked = best?.picked ?? (single ? [single] : []);
    for (const [i, label] of (["A", "B"] as const).entries()) {
      const c = picked[i];
      if (c) days.push({ week, label, date: c.date, reason: c.reason, lighter: c.lighter });
      else skipped.push({ week, label, why: dates.some(nearRace) ? "race" : "noRoom" });
    }
    last = picked.at(-1)?.date ?? last;
    // Keep the rhythm of the last full week, unless the user picked the days.
    if (!input.weekdays && picked.length === 2) usual = picked.map((c) => isoWeekday(c.date));
  }
  return { days, skipped };
}

export interface ScheduledReadySession extends ReadyDay {
  rows: readonly ReadyRow[];
}

/** The plan with days: what is shown in the preview and saved. */
export function scheduleReadyPlan(plan: ReadyPlan, days: readonly ReadyDay[]): ScheduledReadySession[] {
  return days.flatMap((day) => {
    const session = plan.sessions.find((s) => s.week === day.week && s.label === day.label);
    return session ? [{ ...day, rows: day.lighter ? lighterReadyRows(session.rows) : session.rows }] : [];
  });
}

/**
 * Is an existing plan still being trained? Yes when a session without a finished record has no date or lies ahead.
 * `lastDay` = its last session ahead (to start a new plan after it), null when the rest has no dates.
 */
export function runningStrengthPlan(sessions: readonly StrengthSessionWithItems[], today: string): { running: boolean; lastDay: string | null; days: string[] } {
  const open = sessions.filter((s) => s.items.length > 0 && !sessionProgress(s.items).complete);
  const days = open.flatMap((s) => (s.session.plannedOn !== null && s.session.plannedOn >= today ? [s.session.plannedOn] : [])).sort();
  const undated = open.some((s) => s.session.plannedOn === null && !sessionHasRecord(s.items));
  return { running: days.length > 0 || undated, lastDay: undated ? null : (days.at(-1) ?? null), days };
}
