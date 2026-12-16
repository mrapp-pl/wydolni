// Fitbit data from Google Takeout (daily JSON files) → neutral `HealthRecord[]` for the existing import preview (issue #2106).
// Pure: gets already-parsed JSON per file; no Fitbit API, no network. Files seen in Takeout:
//   sleep-YYYY-MM-DD.json               [{ dateOfSleep, startTime, endTime, minutesAsleep, mainSleep, … }]
//   resting_heart_rate-YYYY-MM-DD.json  [{ dateTime: "12/01/26 00:00:00", value: { date, value, error } }]
//   weight-YYYY-MM-DD.json              [{ date: "12/01/26", time, weight, bmi, … }]  (unit = the account's setting)
// Only the main sleep of a night counts (naps are skipped). Every field is optional and checked by hand.

import type { GarminSkipReason } from "./garmin-wellness";
import { HEALTH_LIMITS, type HealthRecord } from "./health-import";

const SRC = "fitbit_export";
const LB_TO_KG = 0.45359237;
const MAX_ENTRIES = 200_000;

export type FitbitFileKind = "sleep" | "resting_hr" | "weight";

export interface FitbitTakeoutFiles {
  sleep?: unknown;
  restingHr?: unknown;
  weight?: unknown;
}

export interface FitbitSkip {
  reason: GarminSkipReason | "nap";
  field: "sleep_minutes" | "resting_hr" | "weight_kg";
}

export interface FitbitTakeoutResult {
  records: HealthRecord[];
  skipped: FitbitSkip[];
}

/** File kind by name (a path inside the archive works too); unknown → null. */
export function classifyFitbitFile(name: string): FitbitFileKind | null {
  const base = (name.split(/[\\/]/).pop() ?? name).toLowerCase();
  if (!base.endsWith(".json")) return null;
  if (/^sleep-\d{4}-\d{2}-\d{2}\.json$/.test(base)) return "sleep";
  if (/^resting_heart_rate-\d{4}-\d{2}-\d{2}\.json$/.test(base)) return "resting_hr";
  if (/^weight-\d{4}-\d{2}-\d{2}\.json$/.test(base)) return "weight";
  return null;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (raw: unknown): unknown[] => (Array.isArray(raw) ? raw.slice(0, MAX_ENTRIES) : raw === undefined ? [] : [raw]);
const numOf = (v: unknown): number | null => {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

/** `YYYY-MM-DD…` or Fitbit's `MM/DD/YY[ hh:mm:ss]` → `YYYY-MM-DD`; anything else → null. */
export function fitbitDay(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  let y: number, m: number, d: number;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})(?:\s|$)/.exec(t);
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (us) [m, d, y] = [Number(us[1]), Number(us[2]), us[3]!.length === 2 ? 2000 + Number(us[3]) : Number(us[3])];
  else return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Fixed instants on a calendar day that stay the same day in Europe/Warsaw (summer and winter time). */
const morningOf = (day: string) => `${day}T07:00:00.000Z`;
const noonOf = (day: string) => `${day}T12:00:00.000Z`;

/**
 * Parses the three Takeout file kinds. `weightUnit` is the unit set in the user's Fitbit account (the file does not say).
 * A night is assigned to `dateOfSleep` (the wake-up day) with `minutesAsleep`, not the time in bed.
 */
export function parseFitbitTakeout(files: FitbitTakeoutFiles, weightUnit: "kg" | "lb" = "kg"): FitbitTakeoutResult {
  const records: HealthRecord[] = [];
  const skipped: FitbitSkip[] = [];
  const seen = new Set<string>();
  const claim = (id: string, field: FitbitSkip["field"]) => {
    if (seen.has(id)) {
      skipped.push({ reason: "duplicate", field });
      return false;
    }
    seen.add(id);
    return true;
  };

  for (const e of list(files.sleep)) {
    if (!isObj(e)) { skipped.push({ reason: "not_an_object", field: "sleep_minutes" }); continue; }
    if (e.mainSleep === false) { skipped.push({ reason: "nap", field: "sleep_minutes" }); continue; }
    const day = fitbitDay(e.dateOfSleep) ?? fitbitDay(e.endTime);
    if (!day) { skipped.push({ reason: "missing_date", field: "sleep_minutes" }); continue; }
    const minutes = numOf(e.minutesAsleep);
    if (minutes === null) { skipped.push({ reason: "missing_time", field: "sleep_minutes" }); continue; }
    if (minutes < HEALTH_LIMITS.sleepMinutesPerSession.min || minutes > HEALTH_LIMITS.sleepMinutesPerSession.max) {
      skipped.push({ reason: "out_of_range", field: "sleep_minutes" });
      continue;
    }
    const id = `sleep:${day}`;
    const end = morningOf(day);
    const start = new Date(Date.parse(end) - Math.round(minutes) * 60_000).toISOString();
    if (claim(id, "sleep_minutes")) records.push({ kind: "sleep", source: SRC, id, start, end });
  }

  for (const e of list(files.restingHr)) {
    if (!isObj(e)) { skipped.push({ reason: "not_an_object", field: "resting_hr" }); continue; }
    const value = isObj(e.value) ? e.value : null;
    const bpm = numOf(value?.value ?? e.value);
    if (bpm === null || bpm === 0) continue; // a day without a measurement is not an error (Fitbit writes 0)
    const day = fitbitDay(value?.date) ?? fitbitDay(e.dateTime);
    if (!day) { skipped.push({ reason: "missing_date", field: "resting_hr" }); continue; }
    const rounded = Math.round(bpm);
    if (rounded < HEALTH_LIMITS.restingHr.min || rounded > HEALTH_LIMITS.restingHr.max) { skipped.push({ reason: "out_of_range", field: "resting_hr" }); continue; }
    const id = `resting_hr:${day}`;
    if (claim(id, "resting_hr")) records.push({ kind: "resting_hr", source: SRC, id, at: noonOf(day), bpm: rounded });
  }

  // Several weigh-ins on one day: the last one in the file wins, like the CSV import.
  const weights = new Map<string, number>();
  for (const e of list(files.weight)) {
    if (!isObj(e)) { skipped.push({ reason: "not_an_object", field: "weight_kg" }); continue; }
    const w = numOf(e.weight);
    if (w === null) continue;
    const day = fitbitDay(e.date);
    if (!day) { skipped.push({ reason: "missing_date", field: "weight_kg" }); continue; }
    const kg = weightUnit === "lb" ? w * LB_TO_KG : w;
    if (kg < HEALTH_LIMITS.weightKg.min || kg > HEALTH_LIMITS.weightKg.max) { skipped.push({ reason: "out_of_range", field: "weight_kg" }); continue; }
    weights.set(day, w);
  }
  for (const [day, value] of weights) {
    records.push({ kind: "weight", source: SRC, id: `weight:${day}`, at: noonOf(day), value, unit: weightUnit });
  }

  return { records, skipped };
}

/** Parsed files grouped by kind; files that are not Fitbit Takeout data are named. */
export function groupFitbitFiles(files: ReadonlyArray<{ name: string; json: unknown }>): { grouped: FitbitTakeoutFiles; unrecognized: string[] } {
  const buckets: Record<FitbitFileKind, unknown[]> = { sleep: [], resting_hr: [], weight: [] };
  const unrecognized: string[] = [];
  for (const f of files) {
    const kind = classifyFitbitFile(f.name);
    if (!kind) { unrecognized.push(f.name); continue; }
    buckets[kind].push(...list(f.json));
  }
  const grouped: FitbitTakeoutFiles = {};
  if (buckets.sleep.length > 0) grouped.sleep = buckets.sleep;
  if (buckets.resting_hr.length > 0) grouped.restingHr = buckets.resting_hr;
  if (buckets.weight.length > 0) grouped.weight = buckets.weight;
  return { grouped, unrecognized };
}
