// Neutral "this month vs last month" review (#1569). The month in progress is compared with the same number of days
// of the previous month (1st..today vs 1st..same day, clamped), so a half-finished month is never "behind".
// A metric is shown only when both periods have enough data. No good/bad judgement; dates are local YYYY-MM-DD.

import { addDays, addMonths, daysBetween, startOfMonth } from "./calendar";
import { withoutOpenDay } from "./local-day";
import { round1, round2 } from "./round";
import { type StrengthLoadRow, withoutJournalDuplicates } from "./strength-load";
import type { LoadActivity } from "./training-load";
import type { TrendDay } from "./trends";
import { weightTrend } from "./wellness";

export const MONTH_DELTA_RULES = {
  /** logged days with kcal needed in each period to compare average intake */
  minKcalDays: 7,
  /** previous-period run km below this: a percentage of a tiny number misleads */
  minPrevKm: 10,
  /** previous-period runs needed to compare the number of sessions */
  minPrevSessions: 3,
  /** weight entries needed in each period for the weight trend change */
  minWeightEntries: 3,
} as const;

export type MonthDeltaKey = "runKm" | "sessions" | "longRunKm" | "kcal" | "weightKg";

export interface MonthDelta {
  key: MonthDeltaKey;
  current: number;
  previous: number;
  /** current - previous (kcal and sessions whole, km/kg one decimal; never -0) */
  diff: number;
  /** relative change in percent; null for weight or when the previous value is 0 */
  pct: number | null;
}

export interface MonthDeltasInput {
  days: readonly TrendDay[];
  runs: readonly { date: string; distanceKm: number }[];
  /** today, local `YYYY-MM-DD` */
  today: string;
}

export interface MonthWindow {
  start: string;
  end: string;
}

/** The month in progress (1st..today) and the same span of the previous month (1st..same day, clamped to its length). */
export function monthWindows(today: string): { current: MonthWindow; previous: MonthWindow } {
  const start = startOfMonth(today);
  const prevStart = addMonths(today, -1);
  const length = daysBetween(prevStart, start);
  const dayOfMonth = daysBetween(start, today) + 1;
  return {
    current: { start, end: today },
    previous: { start: prevStart, end: addDays(prevStart, Math.min(dayOfMonth, length) - 1) },
  };
}

const num = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function snapshot(input: MonthDeltasInput, w: MonthWindow) {
  const inWindow = (d: string) => d >= w.start && d <= w.end;
  const runs = input.runs.filter((r) => inWindow(r.date) && num(r.distanceKm) && r.distanceKm > 0);
  const kcal = input.days.filter((d) => inWindow(d.day)).map((d) => d.intakeKcal).filter(num).filter((v) => v > 0);
  const weight = weightTrend(
    input.days.map((d) => ({ day: d.day, weight_kg: d.weightKg })),
    w.end,
    daysBetween(w.start, w.end) + 1,
  );
  return {
    // two decimals first: 225.95 summed from parts is 225.9499…, and the year screen would show 226 next to our 225.9
    runKm: round2(runs.reduce((s, r) => s + r.distanceKm, 0)),
    sessions: runs.length,
    longRunKm: runs.reduce((m, r) => Math.max(m, r.distanceKm), 0),
    kcalDays: kcal.length,
    avgKcal: mean(kcal),
    weightEntries: weight.points.length,
    weightKg: weight.average,
  };
}

function delta(key: MonthDeltaKey, current: number, previous: number, digits: 0 | 1, withPct: boolean): MonthDelta {
  const round = (n: number) => (digits === 0 ? Math.round(n) : round1(n));
  const diff = round(current - previous);
  return {
    key,
    current: round(current),
    previous: round(previous),
    diff: diff === 0 ? 0 : diff,
    pct: withPct && previous > 0 ? Math.round(((current - previous) / previous) * 100) : null,
  };
}

/** Up to five neutral deltas for the Trends screen, each only when both periods have enough data. */
export function monthDeltas(input: MonthDeltasInput): MonthDelta[] {
  const R = MONTH_DELTA_RULES;
  const w = monthWindows(input.today);
  const closed = { ...input, days: withoutOpenDay(input.days, input.today) };
  const cur = snapshot(closed, w.current);
  const prev = snapshot(closed, w.previous);
  const out: MonthDelta[] = [];
  if (prev.runKm >= R.minPrevKm) out.push(delta("runKm", cur.runKm, prev.runKm, 1, true));
  if (prev.sessions >= R.minPrevSessions) out.push(delta("sessions", cur.sessions, prev.sessions, 0, true));
  if (cur.longRunKm > 0 && prev.longRunKm > 0 && prev.sessions >= R.minPrevSessions) {
    out.push(delta("longRunKm", cur.longRunKm, prev.longRunKm, 1, true));
  }
  if (cur.kcalDays >= R.minKcalDays && prev.kcalDays >= R.minKcalDays && num(cur.avgKcal) && num(prev.avgKcal)) {
    out.push(delta("kcal", cur.avgKcal, prev.avgKcal, 0, true));
  }
  if (cur.weightEntries >= R.minWeightEntries && prev.weightEntries >= R.minWeightEntries && num(cur.weightKg) && num(prev.weightKg)) {
    out.push(delta("weightKg", cur.weightKg, prev.weightKg, 1, false));
  }
  return out;
}

/** Display params for one chip: signed difference and optional percent (`, +9%`); `fmt` formats numbers per locale. */
export function monthDeltaParams(d: MonthDelta, fmt: (n: number, digits: number) => string): { value: string; delta: string; pct: string } {
  const digits = d.key === "kcal" || d.key === "sessions" ? 0 : 1;
  const sign = (n: number, dg: number) => (n > 0 ? `+${fmt(n, dg)}` : n < 0 ? `−${fmt(Math.abs(n), dg)}` : fmt(0, dg));
  return { value: fmt(d.current, digits), delta: sign(d.diff, digits), pct: d.pct === null ? "" : `, ${sign(d.pct, 0)}%` };
}

export interface MonthStrengthInput {
  /** today, local `YYYY-MM-DD` */
  today: string;
  /** strength-module sessions as estimated load rows (`strengthLoadActivities`; date = the day of training) */
  module: readonly Pick<StrengthLoadRow, "date" | "durationS" | "otherDay">[];
  /** journal activities of any sport (date = local day) */
  journal: readonly Pick<LoadActivity, "date" | "durationS" | "sport">[];
}

export interface MonthStrength {
  /** strength sessions this month so far (module + journal `strength`; a day logged in both counts the journal) */
  sessions: number;
  /** the same span of the previous month */
  prevSessions: number;
  /** all training this month so far, whole minutes (journal of any sport + module sessions not already in the journal) */
  trainingMinutes: number;
}

/**
 * Strength line for the month card (#2194): sessions vs the same span of last month and total training time.
 * Uses the same windows as `monthDeltas`. Null when neither period has a strength session.
 */
export function monthStrength(input: MonthStrengthInput): MonthStrength | null {
  const w = monthWindows(input.today);
  const valid = <T extends { durationS: number }>(a: T) => num(a.durationS) && a.durationS > 0;
  const journal = input.journal.filter(valid);
  const module = withoutJournalDuplicates(input.module.filter(valid), journal);
  const inW = (win: MonthWindow) => (a: { date: string }) => a.date >= win.start && a.date <= win.end;
  const sessions = (win: MonthWindow) =>
    module.filter(inW(win)).length + journal.filter((a) => a.sport === "strength").filter(inW(win)).length;
  const cur = sessions(w.current);
  const prev = sessions(w.previous);
  if (cur === 0 && prev === 0) return null;
  const seconds = [...journal, ...module].filter(inW(w.current)).reduce((sum, a) => sum + a.durationS, 0);
  return { sessions: cur, prevSessions: prev, trainingMinutes: Math.round(seconds / 60) };
}
