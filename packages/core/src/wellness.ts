// Waga i regeneracja z wpisów dziennych (kształt tabeli `wellness_days`): trend wagi, progi indywidualne
// z własnej historii (bazowa linia) i ocena dnia przez recovery.ts. To wskazówki treningowe, nie ocena zdrowia.

import { addDays, dayRange, daysBetween } from "./local-day";
import { isWeightLossTooFast } from "./nutrition";
import { type DailyReadings, type RecoveryAssessment, type RecoveryThresholds, assessRecovery } from "./recovery";
import { mean } from "./stats";
import { round1, round2 } from "./round";
import { parseSleepHours } from "./sleep-hours";

export interface WellnessRow {
  day: string;
  weight_kg?: number | null;
  sleep_minutes?: number | null;
  resting_hr?: number | null;
  hrv_ms?: number | null;
  /** gotowość 1–10 (tak zapisuje baza) */
  readiness?: number | null;
  steps?: number | null;
  /** własne oceny dnia w skali 1–5 */
  mood?: number | null;
  energy?: number | null;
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

/** Allowed ranges of the day values typed by hand (same as the `wellness_days` constraints and the web form). */
export const WELLNESS_DAY_RANGES = {
  resting_hr: { min: 20, max: 150 },
  hrv_ms: { min: 1, max: 500 },
  readiness: { min: 1, max: 10 },
  steps: { min: 0, max: 100_000 },
} as const;

/** Scale of the daily self-ratings (mood, energy): 1–5, same as the `wellness_days` constraints. */
export const WELLNESS_RATING = { min: 1, max: 5 } as const;

export type WellnessDayField = keyof typeof WELLNESS_DAY_RANGES;
export type WellnessDayError = "number" | "range";

export interface WellnessDayInput {
  /** Only the fields that were filled in and are valid; an empty field is left out, so it never overwrites a stored value with null. */
  values: Partial<Record<WellnessDayField, number>>;
  errors: Partial<Record<WellnessDayField, WellnessDayError>>;
}

/** Text fields of the phone "day data" card → values to save (whole numbers except HRV) or per-field errors. */
export function parseWellnessDayInput(texts: Partial<Record<WellnessDayField, string>>): WellnessDayInput {
  const values: WellnessDayInput["values"] = {};
  const errors: WellnessDayInput["errors"] = {};
  for (const field of Object.keys(WELLNESS_DAY_RANGES) as WellnessDayField[]) {
    const text = (texts[field] ?? "").trim().replace(/\s/g, "").replace(",", ".");
    if (text === "") continue;
    const n = /^\d+(\.\d+)?$/.test(text) ? Number(text) : Number.NaN;
    const { min, max } = WELLNESS_DAY_RANGES[field];
    if (Number.isNaN(n)) errors[field] = "number";
    else if (n < min || n > max) errors[field] = "range";
    else values[field] = field === "hrv_ms" ? round1(n) : Math.round(n);
  }
  return { values, errors };
}

/** Weight and sleep of one day as typed in the calendar day sheet. */
export interface WeightSleepTexts {
  weight: string;
  sleep: string;
}

/** Allowed body weight, as in the `wellness_days` constraint. */
export const WEIGHT_RANGE_KG = { min: 25, max: 300 } as const;

/** Stored minutes as the field text "7:05": exact, and read back by `parseSleepHours`. */
export function sleepFieldText(minutes: number | null | undefined): string {
  if (!has(minutes) || minutes < 0) return "";
  const m = Math.round(minutes);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}

/**
 * Typed weight and sleep → the values to save. Only fields that differ from `initial` (the prefilled text) are returned,
 * so saving one field never rewrites the other one; an emptied field becomes null, which clears the stored value.
 */
export function parseWeightSleep(
  texts: WeightSleepTexts,
  initial: WeightSleepTexts,
): { values: { weight_kg?: number | null; sleep_minutes?: number | null }; errors: { weight?: WellnessDayError; sleep?: "number" } } {
  const values: { weight_kg?: number | null; sleep_minutes?: number | null } = {};
  const errors: { weight?: WellnessDayError; sleep?: "number" } = {};
  const weight = texts.weight.trim().replace(/\s/g, "").replace(",", ".");
  if (texts.weight.trim() !== initial.weight.trim()) {
    const kg = /^\d+(\.\d+)?$/.test(weight) ? Number(weight) : Number.NaN;
    if (weight === "") values.weight_kg = null;
    else if (Number.isNaN(kg)) errors.weight = "number";
    else if (kg < WEIGHT_RANGE_KG.min || kg > WEIGHT_RANGE_KG.max) errors.weight = "range";
    else values.weight_kg = round2(kg);
  }
  if (texts.sleep.trim() !== initial.sleep.trim()) {
    const hours = parseSleepHours(texts.sleep);
    if (texts.sleep.trim() === "") values.sleep_minutes = null;
    else if (hours === null) errors.sleep = "number";
    else values.sleep_minutes = Math.round(hours * 60);
  }
  return { values, errors };
}
