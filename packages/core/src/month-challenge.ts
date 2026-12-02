// Wyzwanie miesięczne („100 km w styczniu”): rozkład celu km na tygodnie kalendarzowe i biegi.
// Czysta funkcja: tylko arytmetyka na kilometrach i dniach, bez porad treningowych ani zdrowotnych.

import { addMonths, daysBetween, isoWeekday, startOfMonth } from "./calendar";

export interface MonthChallengeInput {
  /** cel w km na cały miesiąc */
  goalKm: number;
  /** dowolna data w miesiącu (RRRR-MM-DD) — liczy się miesiąc */
  month: string;
  /** ile razy w tygodniu biegasz (1–7) */
  runsPerWeek: number;
}

export interface MonthChallengeWeek {
  /** pierwszy i ostatni dzień tygodnia w obrębie miesiąca */
  from: string;
  to: string;
  days: number;
  runs: number;
  km: number;
}

export interface MonthChallengePlan {
  daysInMonth: number;
  totalRuns: number;
  kmPerRun: number;
  kmPerWeek: number;
  kmPerDay: number;
  weeks: MonthChallengeWeek[];
}

export const MONTH_CHALLENGE_MAX_KM = 2000;

/** Plan wyzwania miesięcznego; `null` dla niepoprawnych danych. Biegi dzielone na tygodnie proporcjonalnie do dni (metoda największej reszty). */
export function monthlyChallengePlan(input: MonthChallengeInput): MonthChallengePlan | null {
  const { goalKm, month, runsPerWeek } = input;
  if (!Number.isFinite(goalKm) || goalKm <= 0 || goalKm > MONTH_CHALLENGE_MAX_KM) return null;
  if (!Number.isInteger(runsPerWeek) || runsPerWeek < 1 || runsPerWeek > 7) return null;
  if (!/^\d{4}-\d{2}/.test(month)) return null;

  const first = startOfMonth(month);
  const next = addMonths(first, 1);
  const daysInMonth = daysBetween(first, next);
  const totalRuns = Math.max(1, Math.round((runsPerWeek * daysInMonth) / 7));

  // tygodnie kalendarzowe (pn–nd) przycięte do miesiąca
  const spans: { from: string; to: string; days: number }[] = [];
  let from = first;
  for (let d = 0; d < daysInMonth; ) {
    const days = Math.min(8 - isoWeekday(from), daysInMonth - d);
    const to = `${first.slice(0, 8)}${String(d + days).padStart(2, "0")}`;
    spans.push({ from, to, days });
    d += days;
    from = `${first.slice(0, 8)}${String(d + 1).padStart(2, "0")}`;
  }

  const quotas = spans.map((s) => (totalRuns * s.days) / daysInMonth);
  const runs = quotas.map(Math.floor);
  let left = totalRuns - runs.reduce((a, b) => a + b, 0);
  const order = quotas.map((q, i) => ({ i, rest: q - Math.floor(q) })).sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    runs[i] = (runs[i] ?? 0) + 1;
    left -= 1;
  }

  const kmPerRun = goalKm / totalRuns;
  return {
    daysInMonth,
    totalRuns,
    kmPerRun,
    kmPerWeek: (goalKm * 7) / daysInMonth,
    kmPerDay: goalKm / daysInMonth,
    weeks: spans.map((s, i) => ({ ...s, runs: runs[i]!, km: runs[i]! * kmPerRun })),
  };
}

/** Najbliższe wystąpienie miesiąca (1–12) jako "RRRR-MM-01": bieżący rok, a jeśli miesiąc już minął — następny. */
export function monthDate(month: number, today: string): string {
  const year = Number(today.slice(0, 4));
  const current = Number(today.slice(5, 7));
  return `${month < current ? year + 1 : year}-${String(month).padStart(2, "0")}-01`;
}

/** Domyślny miesiąc wyzwania (1–12): po 20. dniu następny miesiąc (grudzień → styczeń), inaczej bieżący. */
export function defaultChallengeMonth(today: string): number {
  const month = Number(today.slice(5, 7));
  const day = Number(today.slice(8, 10));
  return day > 20 ? (month % 12) + 1 : month;
}
