// Mapowanie rekordów z Apple Health / Health Connect na wiersze dziennika i `wellness_days`.
// Czysta logika: bez importów natywnych i sieciowych. Natywny odczyt (pakiet) to osobna decyzja właściciela.
// Walidacja ręczna (core nie ma Zod); każdy odrzucony rekord dostaje powód. Dane ze Stravy nigdy tu nie trafiają.

import { type ActivitySport, warsawInstantIso, warsawLocalDate } from "./activity-model";
import { WELLNESS_DAY_RANGES, WELLNESS_RATING, type WellnessRow } from "./wellness";
import { sportFromKey } from "./sport-map";

// Code-level tags of where a record came from; never stored (saved days use the existing `data_source` values).
export const HEALTH_SOURCES = ["apple_health", "health_connect", "garmin_export", "csv_import", "fitbit_export", "polar_export", "withings_export", "oura_export", "whoop_export"] as const;
export type HealthSource = (typeof HEALTH_SOURCES)[number];

export type HealthRecord =
  | { kind: "workout"; source: string; id: string; sport: string; start: string; end: string; distanceM?: number; avgHr?: number }
  | { kind: "steps"; source: string; id: string; start: string; end: string; count: number }
  | { kind: "sleep"; source: string; id: string; start: string; end: string }
  | { kind: "resting_hr"; source: string; id: string; at: string; bpm: number }
  // `exact`: the value was typed or stored in the app's own precision (0.1 ms, 0.01 kg), so it is kept, not rounded like a device reading
  | { kind: "hrv"; source: string; id: string; at: string; ms: number; exact?: boolean }
  | { kind: "weight"; source: string; id: string; at: string; value: number; unit: "kg" | "lb" | "g"; exact?: boolean }
  /** the user's own daily ratings (readiness 1–10; mood, energy 1–5), e.g. from the app's wellness CSV (#2235, #2240) */
  | { kind: RatingKind; source: string; id: string; at: string; value: number };

export type RatingKind = "readiness" | "mood" | "energy";

export type RejectReason =
  | "unknown_source"
  | "strava_not_allowed"
  | "bad_id"
  | "bad_time"
  | "bad_range"
  | "bad_unit"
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
  // self-ratings: the wellness form's and database's own scales
  readiness: WELLNESS_DAY_RANGES.readiness,
  rating: WELLNESS_RATING,
  stepsPerRecord: { min: 0, max: 100_000 },
  sleepMinutesPerSession: { min: 20, max: 20 * 60 },
  workoutSeconds: { min: 60, max: 48 * 3600 },
  workoutDistanceM: { min: 0, max: 1_000_000 },
} as const;

const LB_TO_KG = 0.45359237;

/** Nazwa sportu z platformy → nasz sport; nieznane → "other". */
export function mapHealthSport(raw: string): ActivitySport {
  return sportFromKey(raw);
}

const isoMs = (iso: string): number | null => {
  if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(iso)) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
};

/** Rewrites `start` / `end` / `at` to explicit UTC instants (`warsawInstantIso`); unreadable values stay as they are. */
function withInstants(r: HealthRecord): HealthRecord {
  const fix = (v: unknown) => (typeof v === "string" && !/(Z|[+-]\d{2}(:?\d{2})?)$/.test(v.trim()) ? (warsawInstantIso(v) ?? v) : v);
  const o = r as unknown as Record<string, unknown>;
  if (!("start" in o) && !("end" in o) && !("at" in o)) return r;
  const out: Record<string, unknown> = { ...o };
  for (const k of ["start", "end", "at"] as const) if (k in o) out[k] = fix(o[k]);
  return out as unknown as HealthRecord;
}

const within = (v: number, r: { min: number; max: number }) => Number.isFinite(v) && v >= r.min && v <= r.max;
const round1 = (v: number) => Math.round(v * 10) / 10;
const round2 = (v: number) => Math.round(v * 100) / 100;

/** Dzień snu = dzień (Europe/Warsaw) przebudzenia, więc sen przez północ trafia do dnia, w którym się budzimy. */
export function sleepDay(endIso: string): string {
  return warsawLocalDate(endIso);
}

/**
 * Nakładające się lub stykające się segmenty snu → jedna noc (suma długości sumy mnogościowej, nie dodawanie).
 * Odstęp choćby 1 ms zostawia osobne sesje (np. drzemka). Wynik rosnąco po początku.
 */
function mergeSleepSegments(segs: ReadonlyArray<{ s: number; e: number; src: HealthSource }>) {
  const sorted = [...segs].sort((a, b) => a.s - b.s || a.e - b.e);
  const out: Array<{ s: number; e: number; src: HealthSource }> = [];
  for (const seg of sorted) {
    const last = out[out.length - 1];
    if (last && seg.s <= last.e) {
      if (seg.e > last.e) { last.e = seg.e; last.src = seg.src; }
    } else out.push({ ...seg });
  }
  return out;
}

/**
 * Rekordy neutralne → wiersze dziennika/wellness. Deduplikacja po źródło+id (pierwszy wygrywa).
 * Kilka rekordów tego samego dnia: kroki sumujemy, sen łączymy w noce (nakładające się segmenty liczą się raz), tętno spoczynkowe/HRV/wagę bierzemy z najpóźniejszego pomiaru.
 */
export function mapHealthRecords(records: readonly HealthRecord[]): HealthImportResult {
  const rejected: Rejection[] = [];
  const workouts: ImportedWorkout[] = [];
  const seen = new Set<string>();
  const days = new Map<string, { row: ImportedWellnessRow; stamp: Record<string, number> }>();
  const sleepSegments: Array<{ s: number; e: number; src: HealthSource }> = [];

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
  const setLatest = (day: string, source: HealthSource, key: "weight_kg" | "resting_hr" | "hrv_ms" | RatingKind, value: number, ms: number) => {
    const e = dayEntry(day, source);
    if ((e.stamp[key] ?? -Infinity) <= ms) {
      e.row[key] = value;
      e.stamp[key] = ms;
    }
  };

  for (const raw of records) {
    // Zoneless timestamps are Warsaw local time on every device (Date.parse would use the device's zone).
    const r = withInstants(raw);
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
        // Segmenty mogą się nakładać (kilka źródeł, fazy snu): łączymy je po pętli w jedną noc.
        sleepSegments.push({ s, e, src });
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
        setLatest(warsawLocalDate(r.at), src, "hrv_ms", r.exact ? round1(r.ms) : Math.round(r.ms), t);
        break;
      }
      case "readiness":
      case "mood":
      case "energy": {
        const t = isoMs(r.at);
        if (t === null) { reject(r, "bad_time"); continue; }
        if (!within(r.value, r.kind === "readiness" ? HEALTH_LIMITS.readiness : HEALTH_LIMITS.rating)) { reject(r, "out_of_range"); continue; }
        setLatest(warsawLocalDate(r.at), src, r.kind, Math.round(r.value), t);
        break;
      }
      case "weight": {
        const t = isoMs(r.at);
        if (t === null) { reject(r, "bad_time"); continue; }
        if (r.unit !== "kg" && r.unit !== "lb" && r.unit !== "g") { reject(r, "bad_unit"); continue; }
        const kg = r.unit === "lb" ? r.value * LB_TO_KG : r.unit === "g" ? r.value / 1000 : r.value;
        if (!within(kg, HEALTH_LIMITS.weightKg)) { reject(r, "out_of_range"); continue; }
        setLatest(warsawLocalDate(r.at), src, "weight_kg", r.exact ? round2(kg) : round1(kg), t);
        break;
      }
      default:
        reject(r, "bad_range");
        continue;
    }
    seen.add(key);
  }

  for (const night of mergeSleepSegments(sleepSegments)) {
    const row = dayEntry(sleepDay(new Date(night.e).toISOString()), night.src).row;
    row.sleep_minutes = (row.sleep_minutes ?? 0) + Math.round((night.e - night.s) / 60_000);
  }

  const wellness = [...days.values()].map((d) => d.row).sort((a, b) => a.day.localeCompare(b.day));
  workouts.sort((a, b) => a.startIso.localeCompare(b.startIso));
  return { workouts, wellness, rejected };
}
