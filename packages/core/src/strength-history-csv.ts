// Gym history from other apps (#2177): the per-set CSV exports of Strong and Hevy → sessions with exercises and sets,
// ready to save as logged history. Pure, no I/O, no network. Exercise names are matched to the catalog when the
// name or an alias matches exactly; unknown names are kept as typed.
//
// Layouts recognised by their headers:
// - Strong: Date; Workout Name; Exercise Name; Set Order; Weight; [Weight Unit]; Reps; [Distance]; [Distance Unit]; [Seconds]; [RPE] …
// - Hevy:   title, start_time, exercise_title, set_index, set_type, weight_kg | weight_lbs, reps, distance_km | distance_miles, rpe …
// Warm-up sets and rows that are not sets (e.g. rest timers) are skipped; identical rows are counted once.

import { detectDelimiter, norm, parseNumber, splitRows } from "./csv-util";
import { warsawDateTimeToIso, warsawLocalDate } from "./activity-model";
import { daysBetween, isIsoDate, startOfWeek } from "./calendar";
import { matchExercise } from "./strength-catalog";

export const LB_TO_KG = 0.45359237;

export type HistoryFormat = "strong" | "hevy";
export type WeightUnit = "kg" | "lbs";

export interface HistorySet {
  reps: number | null;
  /** kg, rounded to 0.25 kg after a lbs conversion */
  loadKg: number | null;
  /** from RPE as 10 − RPE (RPE 6–10 only), null without RPE */
  rir: number | null;
  distanceM: number | null;
}

export interface HistoryExercise {
  name: string;
  catalogKey: string | null;
  sets: HistorySet[];
}

export interface HistorySession {
  /** local day YYYY-MM-DD */
  date: string;
  workout: string;
  exercises: HistoryExercise[];
}

export interface StrengthHistoryImport {
  format: HistoryFormat;
  sessions: HistorySession[];
  /** set rows used */
  sets: number;
  /** warm-ups and rows that are not sets */
  skipped: number;
  /** identical rows counted once */
  duplicates: number;
  /** names not found in the catalog (kept as typed), sorted */
  unknownExercises: string[];
}

export type StrengthHistoryResult = { ok: true; value: StrengthHistoryImport } | { ok: false; error: "empty" | "format" };

const MONTHS: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};

const ZONED = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?\s*(?:Z|[+-]\d{2}:?\d{2})$/i;

/**
 * Day from `2023-12-28 18:05:00`, `2023-12-28T18:05:00`, `28 Dec 2023, 18:05` or `28.12.2023`; null otherwise.
 * A timestamp with a zone (`…Z`, `…+01:00`) is a moment, so its day is the Warsaw day of that moment; without a zone
 * the written date is already the user's local day and is taken as is.
 */
export function parseHistoryDay(raw: string): string | null {
  const t = raw.trim();
  if (ZONED.test(t)) {
    try {
      return warsawLocalDate(t.replace(" ", "T").replace(/\s+/g, "").replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
    } catch {
      return null;
    }
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (iso) {
    const d = `${iso[1]}-${iso[2]}-${iso[3]}`;
    return isIsoDate(d) ? d : null;
  }
  const en = /^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})/.exec(t);
  if (en) {
    const m = MONTHS[(en[2] ?? "").toLowerCase()];
    const d = m ? `${en[3]}-${m}-${(en[1] ?? "").padStart(2, "0")}` : "";
    return isIsoDate(d) ? d : null;
  }
  const eu = /^(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(t);
  if (eu) {
    const d = `${eu[3]}-${(eu[2] ?? "").padStart(2, "0")}-${(eu[1] ?? "").padStart(2, "0")}`;
    return isIsoDate(d) ? d : null;
  }
  return null;
}

const num = (raw: string | undefined): number | null => {
  const n = parseNumber(raw ?? "");
  return n === null || !Number.isFinite(n) || n < 0 ? null : n;
};
const toKg = (value: number | null, unit: WeightUnit): number | null =>
  value === null ? null : unit === "lbs" ? Math.round(value * LB_TO_KG * 4) / 4 : value;
/** Metres per unit as written in exports ("km", "mi", "miles", "m", "ft", "yd"); empty or unknown → metres. */
const METRES_PER: Record<string, number> = { km: 1000, kilometers: 1000, kilometres: 1000, mi: 1609.344, mile: 1609.344, miles: 1609.344, m: 1, meters: 1, metres: 1, ft: 0.3048, feet: 0.3048, yd: 0.9144, yards: 0.9144 };
export function distanceToMetres(value: number | null, unit: string): number | null {
  if (value === null || value === 0) return null;
  return Math.round(value * (METRES_PER[unit.trim().toLowerCase()] ?? 1));
}
const rirFromRpe = (rpe: number | null): number | null => (rpe !== null && rpe >= 6 && rpe <= 10 ? Math.round(10 - rpe) : null);

/**
 * Catalog entry for a name from Strong or Hevy. Those apps write "Bench Press (Barbell)", "Bench Press (Dumbbell)":
 * the exact name first, then "Dumbbell Bench Press", and the bare name only for barbell or bodyweight (so a dumbbell
 * squat is never filed as the barbell back squat). No match → null (the name is kept as typed).
 */
export function matchHistoryExercise(name: string): ReturnType<typeof matchExercise> {
  const exact = matchExercise(name);
  if (exact) return exact;
  const m = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(name.trim());
  if (!m) return null;
  const base = (m[1] ?? "").trim();
  const equipment = (m[2] ?? "").trim();
  return matchExercise(`${equipment} ${base}`) ?? (/^(barbell|bodyweight)$/i.test(equipment) ? matchExercise(base) : null);
}

interface Columns {
  format: HistoryFormat;
  date: number;
  workout: number;
  exercise: number;
  setOrder: number;
  setType: number;
  weight: number;
  weightUnit: number;
  weightIsLbs: boolean;
  reps: number;
  distance: number;
  /** column with the distance unit (Strong), −1 when the unit is fixed by the header */
  distanceUnit: number;
  /** unit fixed by the header (Hevy `distance_km` / `distance_miles`), "" when a unit column or metres apply */
  fixedDistanceUnit: string;
  rpe: number;
}

function columns(header: readonly string[]): Columns | null {
  const h = header.map(norm);
  const at = (...names: string[]) => h.findIndex((c) => names.includes(c));
  if (at("exercise title") >= 0 && at("start time") >= 0) {
    const kg = at("weight kg");
    const lbs = at("weight lbs");
    const km = at("distance km");
    const miles = at("distance miles");
    return {
      format: "hevy", date: at("start time"), workout: at("title"), exercise: at("exercise title"), setOrder: at("set index"),
      setType: at("set type"), weight: kg >= 0 ? kg : lbs, weightUnit: -1, weightIsLbs: kg < 0 && lbs >= 0, reps: at("reps"),
      distance: km >= 0 ? km : miles, distanceUnit: -1, fixedDistanceUnit: km >= 0 ? "km" : "mi", rpe: at("rpe"),
    };
  }
  if (at("exercise name") >= 0 && at("date") >= 0) {
    return {
      format: "strong", date: at("date"), workout: at("workout name"), exercise: at("exercise name"), setOrder: at("set order"),
      setType: -1, weight: at("weight"), weightUnit: at("weight unit"), weightIsLbs: false, reps: at("reps"),
      distance: at("distance"), distanceUnit: at("distance unit"), fixedDistanceUnit: "", rpe: at("rpe"),
    };
  }
  return null;
}

/**
 * Parses a Strong or Hevy per-set export. `unit` is the weight unit when the file does not say (Strong without a
 * "Weight Unit" column); Hevy says it in the header. Distances: Hevy in km or miles (by header), Strong in its
 * "Distance Unit" column (km, mi, m, ft, yd); a Strong file without that column is taken as metres.
 */
export function parseStrengthHistoryCsv(text: string, options: { unit?: WeightUnit } = {}): StrengthHistoryResult {
  const clean = text.replace(/^﻿/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  if (clean.trim() === "") return { ok: false, error: "empty" };
  const rows = splitRows(clean, detectDelimiter(firstLine)).filter((r) => r.some((c) => c.trim() !== ""));
  const col = columns(rows[0] ?? []);
  if (!col || col.exercise < 0 || col.date < 0) return { ok: false, error: "format" };

  const sessions = new Map<string, HistorySession>();
  const seen = new Set<string>();
  const unknown = new Set<string>();
  let sets = 0;
  let skipped = 0;
  let duplicates = 0;
  for (const row of rows.slice(1)) {
    const cell = (i: number) => (i >= 0 ? (row[i] ?? "").trim() : "");
    const date = parseHistoryDay(cell(col.date));
    const name = cell(col.exercise);
    const order = cell(col.setOrder);
    const type = norm(cell(col.setType));
    if (!date || !name || (order !== "" && !/^\d+$/.test(order)) || type === "warmup") {
      skipped++;
      continue;
    }
    const key = row.map((c) => c.trim()).join("\u0000");
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);
    const unit: WeightUnit = col.weightIsLbs || /^lb/i.test(cell(col.weightUnit)) ? "lbs" : col.weightUnit >= 0 ? "kg" : (options.unit ?? "kg");
    const set: HistorySet = {
      reps: num(cell(col.reps)),
      loadKg: toKg(num(cell(col.weight)), unit),
      rir: rirFromRpe(num(cell(col.rpe))),
      distanceM: distanceToMetres(num(cell(col.distance)), col.fixedDistanceUnit || cell(col.distanceUnit)),
    };
    if (set.loadKg === 0) set.loadKg = null;
    const workout = cell(col.workout) || "Trening";
    const sessionKey = `${date}\u0000${workout}`;
    const session = sessions.get(sessionKey) ?? { date, workout, exercises: [] };
    sessions.set(sessionKey, session);
    let exercise = session.exercises.find((e) => e.name === name);
    if (!exercise) {
      const match = matchHistoryExercise(name);
      if (!match) unknown.add(name);
      exercise = { name, catalogKey: match?.key ?? null, sets: [] };
      session.exercises.push(exercise);
    }
    exercise.sets.push(set);
    sets++;
  }
  if (sets === 0) return { ok: false, error: "empty" };
  const list = [...sessions.values()].sort((a, b) => a.date.localeCompare(b.date) || a.workout.localeCompare(b.workout));
  return { ok: true, value: { format: col.format, sessions: list, sets, skipped, duplicates, unknownExercises: [...unknown].sort((a, b) => a.localeCompare(b, "pl")) } };
}

// ---------- mapping to the plan/log shape (pure; the data layer only writes these rows) ----------

export interface HistoryPrescription {
  exercise: string;
  catalogKey: string | null;
  /** reps of the first set ("8"), or its distance ("40m"); "" when neither is known */
  repsText: string;
  sets: number;
  /** heaviest load of the exercise ("100 kg"), "" for bodyweight */
  loadText: string;
}

const kgText = (kg: number) => `${String(Math.round(kg * 100) / 100).replace(".", ",")} kg`;

/** How an imported exercise reads as a prescription row (the plan side of the logged history). */
export function historyPrescription(e: HistoryExercise): HistoryPrescription {
  const first = e.sets.find((s) => s.reps !== null || s.distanceM !== null);
  const loads = e.sets.map((s) => s.loadKg).filter((x): x is number => x !== null);
  return {
    exercise: e.name.slice(0, 120),
    catalogKey: e.catalogKey,
    repsText: first?.reps != null && first.reps > 0 ? String(first.reps) : first?.distanceM != null ? `${first.distanceM}m` : "",
    sets: e.sets.length,
    loadText: loads.length > 0 ? kgText(Math.max(...loads)) : "",
  };
}

/** Week number of `date` counted from the week of the first imported day (1-based, Monday weeks). */
export function historyWeekNumber(firstDate: string, date: string): number {
  return Math.floor(daysBetween(startOfWeek(firstDate), date) / 7) + 1;
}

/** Timestamp stored as `logged_at` for an imported day: noon in Warsaw (keeps the day in any time zone shown). */
export function historyLoggedAt(date: string): string {
  return warsawDateTimeToIso(date, "12:00") ?? `${date}T11:00:00.000Z`;
}
