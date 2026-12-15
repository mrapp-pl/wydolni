// Podsumowanie ukończonego planu: tylko liczby z własnych danych użytkownika (bez zdrowotnych), tekst do skopiowania.

import { addDays, startOfWeek } from "./calendar";
import { shareMessage } from "./share-message";
import { round1 } from "./round";
import { pluralPl } from "./text";
import { formatDecimalTrim } from "./calculators";

export interface PlanSummaryDay {
  date: string;
  /** `skipped` nie liczy się do planu */
  status: string;
}

export interface PlanSummaryRun {
  date: string;
  distanceKm: number;
}

export interface PlanSummary {
  /** liczba dni z biegiem w czasie trwania planu */
  runs: number;
  totalKm: number;
  longestKm: number;
  /** najdłuższa seria kolejnych tygodni planu z co najmniej jednym biegiem */
  weekStreak: number;
  /** dni planu (bez pominiętych) wykonane, tzn. z biegiem w tym dniu */
  plannedDone: number;
  plannedTotal: number;
}


/** Link w tekście — jedyne miejsce, do którego prowadzi karta. */
export const PLAN_SUMMARY_URL = "https://www.wydolni.pl/plan-na-cel";

/**
 * Podsumowanie planu albo `null`, gdy plan jest niepełny: brak dni planu albo ostatni dzień planu jeszcze nie minął
 * (`today` ≤ ostatni dzień). Plan bez żadnego biegu też zwraca podsumowanie z zerami — karta decyduje, czy je pokazać.
 */
export function planSummary(days: readonly PlanSummaryDay[], runs: readonly PlanSummaryRun[], today: string): PlanSummary | null {
  const planned = days.filter((d) => d.status !== "skipped").map((d) => d.date).sort();
  if (planned.length === 0) return null;
  const first = planned[0]!;
  const last = planned.at(-1)!;
  if (today <= last) return null;

  const inRange = runs.filter((r) => r.date >= first && r.date <= last && r.distanceKm > 0);
  const byDay = new Map<string, number>();
  for (const r of inRange) byDay.set(r.date, (byDay.get(r.date) ?? 0) + r.distanceKm);

  const weeks = new Set([...byDay.keys()].map(startOfWeek));
  let streak = 0;
  let best = 0;
  for (let w = startOfWeek(first); w <= last; w = addDays(w, 7)) {
    streak = weeks.has(w) ? streak + 1 : 0;
    best = Math.max(best, streak);
  }

  return {
    runs: byDay.size,
    totalKm: round1([...byDay.values()].reduce((s, v) => s + v, 0)),
    longestKm: round1(Math.max(0, ...byDay.values())),
    weekStreak: best,
    plannedDone: planned.filter((d) => byDay.has(d)).length,
    plannedTotal: planned.length,
  };
}

const fmtKm = (km: number) => formatDecimalTrim(km, 2);

/** Tekst do skopiowania: mieści się w jednym SMS-ie (≤ 160 znaków) i kończy się linkiem do /plan-na-cel. */
export function planSummaryText(s: PlanSummary): string {
  const intro = `Skończyłem/am plan: ${s.runs} ${pluralPl(s.runs, "bieg", "biegi", "biegów")}, ${fmtKm(s.totalKm)} km, najdłuższy ${fmtKm(s.longestKm)} km`;
  return shareMessage(intro, PLAN_SUMMARY_URL).text;
}
