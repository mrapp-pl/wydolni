// Pliki wellness z „Export Your Data” Garmin Connect (sen, tętno spoczynkowe, HRV) → neutralne `HealthRecord[]`.
// Czysta logika: dostaje już sparsowany JSON (tablice albo obiekty z tablicą), bez dostępu do API Garmin i bez sieci.
// Kształt plików bywa różny między wersjami eksportu, więc wszystkie pola są opcjonalne i sprawdzane ręcznie.
// Dane ze Stravy tu nie występują; wynik przechodzi przez `mapHealthRecords` (źródło `garmin_export`).

import { warsawLocalDate } from "./activity-model";
import { HEALTH_LIMITS, type HealthRecord } from "./health-import";

const SRC = "garmin_export";

export interface GarminWellnessFiles {
  /** Zawartość plików `*_sleepData.json`. */
  sleep?: unknown;
  /** Zawartość plików z dziennym podsumowaniem (`UDSFile_*.json`, pole `restingHeartRate`). */
  summaries?: unknown;
  /** Zawartość plików statusu zdrowia / HRV (`*_healthStatusData.json`). */
  hrv?: unknown;
  /** Zawartość plików pomiarów ciała (`*_userBioMetrics.json`): waga z wagi Garmin Index albo wpisana ręcznie (#2189). */
  biometrics?: unknown;
}

export type GarminSkipReason = "not_an_object" | "missing_date" | "missing_time" | "bad_range" | "out_of_range" | "duplicate";

export interface GarminSkip {
  file: "sleep" | "summaries" | "hrv" | "biometrics";
  reason: GarminSkipReason;
}

export interface GarminWellnessResult {
  records: HealthRecord[];
  skipped: GarminSkip[];
}

const MAX_ENTRIES = 200_000;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Plik może być tablicą wpisów albo obiektem z jedną tablicą w środku. */
function entries(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw.slice(0, MAX_ENTRIES);
  if (isObj(raw)) {
    for (const v of Object.values(raw)) if (Array.isArray(v)) return v.slice(0, MAX_ENTRIES);
    return [raw];
  }
  return [];
}

const numOf = (v: unknown): number | null => {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

/** Znaczniki GMT bez strefy ("2026-12-01T21:10:00.0") traktujemy jako UTC; z "Z"/przesunięciem — jak podano; liczba = epoch. */
function toIso(v: unknown): string | null {
  if (typeof v === "number" && Number.isFinite(v)) {
    const ms = v < 1e11 ? v * 1000 : v;
    const d = new Date(ms);
    return Number.isFinite(d.getTime()) ? d.toISOString() : null;
  }
  if (typeof v !== "string") return null;
  const s = v.trim().replace(" ", "T");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return null;
  const withZone = /(Z|[+-]\d{2}:?\d{2})$/.test(s) ? s : `${s}Z`;
  const ms = Date.parse(withZone);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

const calendarDate = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(v.trim());
  if (!m?.[1]) return null;
  return Number.isFinite(Date.parse(`${m[1]}T00:00:00Z`)) ? m[1] : null;
};

/** Południe UTC danego dnia kalendarzowego: w Europe/Warsaw zawsze ten sam dzień. */
const noonOf = (day: string) => `${day}T12:00:00.000Z`;

export function parseGarminWellnessExport(files: GarminWellnessFiles): GarminWellnessResult {
  const records: HealthRecord[] = [];
  const skipped: GarminSkip[] = [];
  const seen = new Set<string>();
  const skip = (file: GarminSkip["file"], reason: GarminSkipReason) => { skipped.push({ file, reason }); };
  const claim = (id: string, file: GarminSkip["file"]) => {
    if (seen.has(id)) { skip(file, "duplicate"); return false; }
    seen.add(id);
    return true;
  };

  const addSleep = (startRaw: unknown, endRaw: unknown, asleepS: number | null) => {
    const start = toIso(startRaw), end = toIso(endRaw);
    if (!start || !end) { skip("sleep", "missing_time"); return; }
    const windowMs = Date.parse(end) - Date.parse(start);
    if (windowMs <= 0) { skip("sleep", "bad_range"); return; }
    // Okno snu zawiera czuwanie; gdy znamy sekundy snu, skracamy początek (koniec = dzień przebudzenia zostaje).
    const effectiveMs = asleepS !== null && asleepS > 0 && asleepS * 1000 <= windowMs ? asleepS * 1000 : windowMs;
    const minutes = Math.round(effectiveMs / 60_000);
    if (minutes < HEALTH_LIMITS.sleepMinutesPerSession.min || minutes > HEALTH_LIMITS.sleepMinutesPerSession.max) { skip("sleep", "out_of_range"); return; }
    const s = new Date(Date.parse(end) - effectiveMs).toISOString();
    if (claim(`sleep:${s}:${end}`, "sleep")) records.push({ kind: "sleep", source: SRC, id: `sleep:${s}:${end}`, start: s, end });
  };

  for (const e of entries(files.sleep)) {
    if (!isObj(e)) { skip("sleep", "not_an_object"); continue; }
    const parts = [e.deepSleepSeconds, e.lightSleepSeconds, e.remSleepSeconds].map(numOf);
    const asleep = parts.some((p) => p !== null) ? parts.reduce<number>((a, p) => a + (p ?? 0), 0) : null;
    addSleep(e.sleepStartTimestampGMT ?? e.sleepStartTimestamp, e.sleepEndTimestampGMT ?? e.sleepEndTimestamp, asleep);
    if (Array.isArray(e.napList)) {
      for (const n of e.napList.slice(0, 50)) {
        if (isObj(n)) addSleep(n.napStartTimestampGMT ?? n.startTimestampGMT, n.napEndTimestampGMT ?? n.endTimestampGMT, null);
      }
    }
  }

  for (const e of entries(files.summaries)) {
    if (!isObj(e)) { skip("summaries", "not_an_object"); continue; }
    const bpm = numOf(e.restingHeartRate);
    if (bpm === null) continue; // dzień bez pomiaru to nie błąd
    const day = calendarDate(e.calendarDate);
    if (!day) { skip("summaries", "missing_date"); continue; }
    if (bpm < HEALTH_LIMITS.restingHr.min || bpm > HEALTH_LIMITS.restingHr.max) { skip("summaries", "out_of_range"); continue; }
    const id = `resting_hr:${day}`;
    if (claim(id, "summaries")) records.push({ kind: "resting_hr", source: SRC, id, at: noonOf(day), bpm });
  }

  for (const e of entries(files.hrv)) {
    if (!isObj(e)) { skip("hrv", "not_an_object"); continue; }
    let ms: number | null = null;
    if (Array.isArray(e.metrics)) {
      for (const m of e.metrics) {
        if (isObj(m) && typeof m.type === "string" && m.type.toUpperCase() === "HRV") { ms = numOf(m.value); break; }
      }
    }
    if (ms === null && isObj(e.hrvSummary)) ms = numOf(e.hrvSummary.lastNightAvg);
    if (ms === null) ms = numOf(e.lastNightAvg ?? e.hrvValue);
    if (ms === null) continue; // brak HRV tej nocy
    const day = calendarDate(e.calendarDate);
    if (!day) { skip("hrv", "missing_date"); continue; }
    if (ms < HEALTH_LIMITS.hrvMs.min || ms > HEALTH_LIMITS.hrvMs.max) { skip("hrv", "out_of_range"); continue; }
    const id = `hrv:${day}`;
    if (claim(id, "hrv")) records.push({ kind: "hrv", source: SRC, id, at: noonOf(day), ms });
  }

  // Waga: pole `weight` w gramach (eksport Garmin), albo jawnie `weightInGrams` / `weightKg`. Kilka pomiarów jednego
  // dnia — wygrywa ostatni w pliku (jak w imporcie CSV); zakres sprawdza `mapHealthRecords`.
  const weights = new Map<string, { value: number; unit: "g" | "kg" }>();
  for (const e of entries(files.biometrics)) {
    if (!isObj(e)) { skip("biometrics", "not_an_object"); continue; }
    const grams = numOf(e.weightInGrams);
    const kg = numOf(e.weightKg ?? e.weightInKg);
    const raw = numOf(e.weight);
    const w = grams !== null ? { value: grams, unit: "g" as const }
      : kg !== null ? { value: kg, unit: "kg" as const }
      : raw !== null ? (raw > 1000 ? { value: raw, unit: "g" as const } : { value: raw, unit: "kg" as const })
      : null;
    if (w === null || w.value <= 0) continue; // wpis bez wagi (np. sam wzrost) to nie błąd
    const meta = isObj(e.metaData) ? e.metaData : {};
    const stamp = toIso(meta.timestampGMT ?? e.timestampGMT ?? e.timestamp ?? e.samplePk);
    const day = calendarDate(meta.calendarDate ?? e.calendarDate) ?? (stamp ? warsawLocalDate(stamp) : null);
    if (!day) { skip("biometrics", "missing_date"); continue; }
    if (weights.has(day)) skip("biometrics", "duplicate");
    weights.set(day, w);
  }
  for (const [day, w] of weights) records.push({ kind: "weight", source: SRC, id: `weight:${day}`, at: noonOf(day), value: w.value, unit: w.unit });

  return { records, skipped };
}
