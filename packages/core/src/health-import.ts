// Mapowanie rekordów z Apple Health / Health Connect na wiersze dziennika i `wellness_days`.
// Czysta logika: bez importów natywnych i sieciowych. Natywny odczyt (pakiet) to osobna decyzja właściciela.
// Walidacja ręczna (core nie ma Zod); każdy odrzucony rekord dostaje powód. Dane ze Stravy nigdy tu nie trafiają.

import { type ActivitySport, warsawLocalDate } from "./activity-model";
import { type WellnessRow } from "./wellness";

export const HEALTH_SOURCES = ["apple_health", "health_connect", "garmin_export", "csv_import"] as const;
export type HealthSource = (typeof HEALTH_SOURCES)[number];

export type HealthRecord =
  | { kind: "workout"; source: string; id: string; sport: string; start: string; end: string; distanceM?: number; avgHr?: number }
  | { kind: "steps"; source: string; id: string; start: string; end: string; count: number }
  | { kind: "sleep"; source: string; id: string; start: string; end: string }
  | { kind: "resting_hr"; source: string; id: string; at: string; bpm: number }
  | { kind: "hrv"; source: string; id: string; at: string; ms: number }
  | { kind: "weight"; source: string; id: string; at: string; value: number; unit: "kg" | "lb" | "g" };

export type RejectReason =
  | "unknown_source"
  | "strava_not_allowed"
  | "bad_id"
  | "bad_time"
  | "bad_range"
  | "out_of_range"
  | "duplicate";

export interface Rejection {
  id: string;
  source: string;
  reason: RejectReason;
}

export interface ImportedWorkout {
  source: HealthSource;
  externalId: string;
  sport: ActivitySport;
  day: string;
  startIso: string;
  durationS: number;
  distanceM: number | null;
  avgHr: number | null;
}

export type ImportedWellnessRow = WellnessRow & { source: HealthSource };

export interface HealthImportResult {
  workouts: ImportedWorkout[];
  wellness: ImportedWellnessRow[];
  rejected: Rejection[];
}

/** Zakresy wiarygodności (poza nimi rekord odrzucamy, nie przycinamy). */
export const HEALTH_LIMITS = {
  weightKg: { min: 20, max: 300 },
  restingHr: { min: 25, max: 130 },
  hrvMs: { min: 5, max: 300 },
  avgHr: { min: 30, max: 230 },
  stepsPerRecord: { min: 0, max: 100_000 },
  sleepMinutesPerSession: { min: 20, max: 20 * 60 },
  workoutSeconds: { min: 60, max: 48 * 3600 },
  workoutDistanceM: { min: 0, max: 1_000_000 },
} as const;

const LB_TO_KG = 0.45359237;

const SPORTS: Record<string, ActivitySport> = {
  running: "run",
  run: "run",
  trail_running: "trail_run",
  treadmill_running: "treadmill",
  walking: "walk",
  walk: "walk",
  hiking: "hike",
  hike: "hike",
  cycling: "ride",
  biking: "ride",
  swimming: "swim",
  strength_training: "strength",
  traditional_strength_training: "strength",
};

/** Nazwa sportu z platformy → nasz sport; nieznane → "other". */
export function mapHealthSport(raw: string): ActivitySport {
  return SPORTS[raw.trim().toLowerCase().replace(/[\s-]+/g, "_")] ?? "other";
}

const isoMs = (iso: string): number | null => {
  if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(iso)) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
};

const within = (v: number, r: { min: number; max: number }) => Number.isFinite(v) && v >= r.min && v <= r.max;
const round1 = (v: number) => Math.round(v * 10) / 10;

/** Dzień snu = dzień (Europe/Warsaw) przebudzenia, więc sen przez północ trafia do dnia, w którym się budzimy. */
export function sleepDay(endIso: string): string {
  return warsawLocalDate(endIso);
}

/**
 * Rekordy neutralne → wiersze dziennika/wellness. Deduplikacja po źródło+id (pierwszy wygrywa).
 * Kilka rekordów tego samego dnia: kroki i sen sumujemy, tętno spoczynkowe/HRV/wagę bierzemy z najpóźniejszego pomiaru.
 */
export function mapHealthRecords(records: readonly HealthRecord[]): HealthImportResult {
  const rejected: Rejection[] = [];
  const workouts: ImportedWorkout[] = [];
  const seen = new Set<string>();
  const days = new Map<string, { row: ImportedWellnessRow; stamp: Record<string, number> }>();

  const reject = (r: HealthRecord, reason: RejectReason) => {
    rejected.push({ id: String(r.id ?? ""), source: String(r.source ?? ""), reason });
  };
  const dayEntry = (day: string, source: HealthSource) => {
    let e = days.get(day);
    if (!e) {
      e = { row: { day, source }, stamp: {} };
      days.set(day, e);
    }
    return e;
  };
  /** Pole „ostatni pomiar dnia wygrywa”. */
  const setLatest = (day: string, source: HealthSource, key: "weight_kg" | "resting_hr" | "hrv_ms", value: number, ms: number) => {
    const e = dayEntry(day, source);
    if ((e.stamp[key] ?? -Infinity) <= ms) {
      e.row[key] = value;
      e.stamp[key] = ms;
    }
  };

  for (const r of records) {
    const source = String(r.source ?? "");
    if (source.toLowerCase().includes("strava")) { reject(r, "strava_not_allowed"); continue; }
    if (!(HEALTH_SOURCES as readonly string[]).includes(source)) { reject(r, "unknown_source"); continue; }
    const src = source as HealthSource;
    if (typeof r.id !== "string" || r.id.trim() === "") { reject(r, "bad_id"); continue; }
    const key = `${src}:${r.id}`;
    if (seen.has(key)) { reject(r, "duplicate"); continue; }

    switch (r.kind) {
      case "workout": {
        const s = isoMs(r.start), e = isoMs(r.end);
        if (s === null || e === null) { reject(r, "bad_time"); continue; }
        const durationS = Math.round((e - s) / 1000);
        if (!within(durationS, HEALTH_LIMITS.workoutSeconds)) { reject(r, e <= s ? "bad_range" : "out_of_range"); continue; }
        if (r.distanceM !== undefined && !within(r.distanceM, HEALTH_LIMITS.workoutDistanceM)) { reject(r, "out_of_range"); continue; }
        if (r.avgHr !== undefined && !within(r.avgHr, HEALTH_LIMITS.avgHr)) { reject(r, "out_of_range"); continue; }
        workouts.push({
          source: src,
          externalId: r.id,
          sport: mapHealthSport(r.sport),
          day: warsawLocalDate(r.start),
          startIso: r.start,
          durationS,
          distanceM: r.distanceM === undefined ? null : Math.round(r.distanceM),
          avgHr: r.avgHr === undefined ? null : Math.round(r.avgHr),
        });
        break;
      }
      case "steps": {
        const s = isoMs(r.start), e = isoMs(r.end);
        if (s === null || e === null) { reject(r, "bad_time"); continue; }
        if (e < s) { reject(r, "bad_range"); continue; }
        if (!within(r.count, HEALTH_LIMITS.stepsPerRecord)) { reject(r, "out_of_range"); continue; }
        const row = dayEntry(warsawLocalDate(r.start), src).row;
        row.steps = (row.steps ?? 0) + Math.round(r.count);
        break;
      }
      case "sleep": {
        const s = isoMs(r.start), e = isoMs(r.end);
        if (s === null || e === null) { reject(r, "bad_time"); continue; }
        if (e <= s) { reject(r, "bad_range"); continue; }
        const minutes = Math.round((e - s) / 60_000);
        if (!within(minutes, HEALTH_LIMITS.sleepMinutesPerSession)) { reject(r, "out_of_range"); continue; }
        const row = dayEntry(sleepDay(r.end), src).row;
        row.sleep_minutes = (row.sleep_minutes ?? 0) + minutes;
        break;
      }
      case "resting_hr": {
        const t = isoMs(r.at);
        if (t === null) { reject(r, "bad_time"); continue; }
        if (!within(r.bpm, HEALTH_LIMITS.restingHr)) { reject(r, "out_of_range"); continue; }
        setLatest(warsawLocalDate(r.at), src, "resting_hr", Math.round(r.bpm), t);
        break;
      }
      case "hrv": {
        const t = isoMs(r.at);
        if (t === null) { reject(r, "bad_time"); continue; }
        if (!within(r.ms, HEALTH_LIMITS.hrvMs)) { reject(r, "out_of_range"); continue; }
        setLatest(warsawLocalDate(r.at), src, "hrv_ms", Math.round(r.ms), t);
        break;
      }
      case "weight": {
        const t = isoMs(r.at);
        if (t === null) { reject(r, "bad_time"); continue; }
        const kg = r.unit === "lb" ? r.value * LB_TO_KG : r.unit === "g" ? r.value / 1000 : r.value;
        if (!within(kg, HEALTH_LIMITS.weightKg)) { reject(r, "out_of_range"); continue; }
        setLatest(warsawLocalDate(r.at), src, "weight_kg", round1(kg), t);
        break;
      }
      default:
        reject(r, "bad_range");
        continue;
    }
    seen.add(key);
  }

  const wellness = [...days.values()].map((d) => d.row).sort((a, b) => a.day.localeCompare(b.day));
  workouts.sort((a, b) => a.startIso.localeCompare(b.startIso));
  return { workouts, wellness, rejected };
}
