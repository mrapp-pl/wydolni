// Neutral "this month vs last month" review (#1569). The month in progress is compared with the same number of days
// of the previous month (1st..today vs 1st..same day, clamped), so a half-finished month is never "behind".
// A metric is shown only when both periods have enough data. No good/bad judgement; dates are local YYYY-MM-DD.

import { addDays, addMonths, daysBetween, startOfMonth } from "./calendar";
import { round1 } from "./round";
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
    runKm: runs.reduce((s, r) => s + r.distanceKm, 0),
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
  const cur = snapshot(input, w.current);
  const prev = snapshot(input, w.previous);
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
