// Waga i regeneracja z wpisów dziennych (kształt tabeli `wellness_days`): trend wagi, progi indywidualne
// z własnej historii (bazowa linia) i ocena dnia przez recovery.ts. To wskazówki treningowe, nie ocena zdrowia.

import { addDays, dayRange, daysBetween } from "./local-day";
import { isWeightLossTooFast } from "./nutrition";
import { type DailyReadings, type RecoveryAssessment, type RecoveryThresholds, assessRecovery } from "./recovery";
import { mean } from "./stats";
import { round1 } from "./round";

export interface WellnessRow {
  day: string;
  weight_kg?: number | null;
  sleep_minutes?: number | null;
  resting_hr?: number | null;
  hrv_ms?: number | null;
  /** gotowość 1–10 (tak zapisuje baza) */
  readiness?: number | null;
  steps?: number | null;
}

const has = (v: number | null | undefined): v is number => v !== null && v !== undefined && Number.isFinite(v);

/** Wiersze dnia → odczyty dla recovery.ts (sen w godzinach, gotowość 1–10 → 0–100). */
export function toDailyReadings(rows: WellnessRow[]): DailyReadings[] {
  return rows.map((r) => ({
    date: r.day,
    rhr: has(r.resting_hr) ? r.resting_hr : undefined,
    hrv: has(r.hrv_ms) ? r.hrv_ms : undefined,
    sleepHours: has(r.sleep_minutes) ? r.sleep_minutes / 60 : undefined,
    readiness: has(r.readiness) ? r.readiness * 10 : undefined,
  }));
}

/** Bazowa linia: progi RHR i HRV liczone z Twojej historii (bez dnia ocenianego). */
export const BASELINE = {
  /** ile dni wstecz bierzemy pod uwagę */
  days: 28,
  /** minimum pomiarów, żeby wyznaczyć próg */
  minSamples: 5,
  /** flaga, gdy RHR wyższe o tyle uderzeń od średniej */
  rhrAboveBpm: 5,
  /** flaga, gdy HRV niższe niż ten ułamek średniej */
  hrvBelowFraction: 0.85,
} as const;


/** Progi indywidualne z ostatnich 28 dni przed `day`. Za mało pomiarów = brak progu (brak oceny wskaźnika). */
export function personalThresholds(rows: WellnessRow[], day: string): RecoveryThresholds & { rhrBaseline?: number; hrvBaseline?: number } {
  const from = addDays(day, -BASELINE.days);
  const window = rows.filter((r) => r.day >= from && r.day < day);
  const rhr = window.map((r) => r.resting_hr).filter(has);
  const hrv = window.map((r) => r.hrv_ms).filter(has);
  const result: RecoveryThresholds & { rhrBaseline?: number; hrvBaseline?: number } = {};
  if (rhr.length >= BASELINE.minSamples) {
    result.rhrBaseline = Math.round(mean(rhr));
    result.rhrMax = result.rhrBaseline + BASELINE.rhrAboveBpm;
  }
  if (hrv.length >= BASELINE.minSamples) {
    result.hrvBaseline = Math.round(mean(hrv));
    result.hrvMin = Math.round(result.hrvBaseline * BASELINE.hrvBelowFraction);
  }
  return result;
}

/**
 * Ocena regeneracji na `day` (ostatnie 7 dni do `day` włącznie). Bez wpisu z tego dnia → null,
 * żeby nie oceniać dnia cudzymi danymi.
 */
export function recoveryForDay(rows: WellnessRow[], day: string, thresholds?: RecoveryThresholds): RecoveryAssessment | null {
  if (!rows.some((r) => r.day === day)) return null;
  const days = new Set(dayRange(day, 7));
  const recent = rows.filter((r) => days.has(r.day));
  return assessRecovery({ readings: toDailyReadings(recent), thresholds: thresholds ?? personalThresholds(rows, day) });
}

export interface WeightTrend {
  points: { day: string; kg: number }[];
  average: number | null;
  /** ostatni − pierwszy pomiar w oknie (kg); null przy < 2 pomiarach */
  changeKg: number | null;
  /** spadek szybszy niż 0,5 kg/tydz. (sygnał niedoboru energii — przerwij deficyt) */
  lossTooFast: boolean;
}

/** Od tylu dni między pierwszym a ostatnim pomiarem oceniamy tempo spadku (krócej = szum wody). */
export const WEIGHT_TREND_MIN_SPAN_DAYS = 4;

/** Trend wagi z `days` ostatnich dni kończących się na `end`. */
export function weightTrend(rows: WellnessRow[], end: string, days = 7): WeightTrend {
  const window = new Set(dayRange(end, days));
  const points = rows
    .filter((r) => window.has(r.day) && has(r.weight_kg))
    .map((r) => ({ day: r.day, kg: r.weight_kg as number }))
    .sort((a, b) => a.day.localeCompare(b.day));
  if (points.length === 0) return { points, average: null, changeKg: null, lossTooFast: false };
  const first = points[0]!;
  const last = points[points.length - 1]!;
  const span = daysBetween(first.day, last.day);
  return {
    points,
    average: round1(mean(points.map((p) => p.kg))),
    changeKg: points.length >= 2 ? round1(last.kg - first.kg) : null,
    lossTooFast: span >= WEIGHT_TREND_MIN_SPAN_DAYS && isWeightLossTooFast(first.kg, last.kg, span),
  };
}

/** Ostatnia znana waga do `day` włącznie (do wyliczeń żywienia). */
export function latestWeight(rows: WellnessRow[], day: string): number | null {
  const found = rows
    .filter((r) => r.day <= day && has(r.weight_kg))
    .sort((a, b) => b.day.localeCompare(a.day))[0];
  return found ? (found.weight_kg as number) : null;
}

/** Ranges of the quick day entry (same limits as the `wellness_days` constraints). */
export const QUICK_WELLNESS_RANGE = {
  weightKg: { min: 25, max: 300 },
  sleepHours: { min: 0, max: 24 },
} as const;

export interface QuickWellnessValues {
  weight_kg: number | null;
  sleep_minutes: number | null;
}

/** Weight (kg) and sleep (hours) from the calendar day sheet → values stored in `wellness_days` (sleep in whole minutes). `null` clears a field. */
export function quickWellnessValues(input: { weightKg: number | null; sleepHours: number | null }): QuickWellnessValues {
  return {
    weight_kg: input.weightKg === null ? null : round1(input.weightKg),
    sleep_minutes: input.sleepHours === null ? null : Math.round(input.sleepHours * 60),
  };
}
