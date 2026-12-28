// Podgląd importu zdrowotnego przed zapisem: ile dni, jaki zakres, co pominięto i które istniejące dni zostałyby nadpisane.
// Czysta logika (bez sieci i bez zapisu) — wspólna dla plików Garmin i, później, Apple Health / Health Connect.

import { type AppleHealthParseResult, type AppleHealthSkipReason } from "./apple-health-parser";
import { type FitbitSkip, type FitbitTakeoutFiles, groupFitbitFiles, parseFitbitTakeout } from "./fitbit-takeout";
import { type GarminSkip, type GarminSkipReason, type GarminWellnessFiles, parseGarminWellnessExport } from "./garmin-wellness";
import { type HealthRecord, type ImportedWellnessRow, type RatingKind, type RejectReason, mapHealthRecords } from "./health-import";
import { parseOuraSleepCsv } from "./oura-export";
import { type WellnessRow } from "./wellness";
import { parseWithingsWeightCsv } from "./withings-export";
import { parseWhoopCyclesCsv } from "./whoop-export";

export type GarminFileKind = "sleep" | "summaries" | "hrv" | "biometrics";

/** Rodzaj pliku wellness z eksportu Garmin po nazwie (ścieżka w archiwum też działa). Nieznany = null. */
export function classifyGarminFile(name: string): GarminFileKind | null {
  const base = (name.split(/[\\/]/).pop() ?? name).toLowerCase();
  if (!base.endsWith(".json")) return null;
  if (base.includes("sleepdata")) return "sleep";
  if (base.includes("healthstatusdata")) return "hrv";
  if (base.startsWith("udsfile")) return "summaries";
  if (base.includes("biometrics")) return "biometrics";
  return null;
}

/** Zawartości plików (już sparsowany JSON) pogrupowane wg rodzaju. */
export function groupGarminFiles(files: ReadonlyArray<{ name: string; json: unknown }>): { grouped: GarminWellnessFiles; unrecognized: string[] } {
  const buckets: Record<GarminFileKind, unknown[]> = { sleep: [], summaries: [], hrv: [], biometrics: [] };
  const unrecognized: string[] = [];
  for (const f of files) {
    const kind = classifyGarminFile(f.name);
    if (!kind) { unrecognized.push(f.name); continue; }
    buckets[kind].push(f.json);
  }
  const grouped: GarminWellnessFiles = {};
  for (const kind of ["sleep", "summaries", "hrv", "biometrics"] as const) if (buckets[kind].length > 0) grouped[kind] = buckets[kind].flat();
  return { grouped, unrecognized };
}

export type PreviewField = "weight_kg" | "sleep_minutes" | "resting_hr" | "hrv_ms" | "steps" | RatingKind;
const FIELDS: PreviewField[] = ["weight_kg", "sleep_minutes", "resting_hr", "hrv_ms", "steps", "readiness", "mood", "energy"];

export interface PreviewOverwrite {
  day: string;
  fields: PreviewField[];
}

export interface HealthImportPreview {
  /** Wiersze do zapisu po potwierdzeniu (dzień + tylko pola z pliku). */
  rows: ImportedWellnessRow[];
  days: number;
  from: string | null;
  to: string | null;
  newDays: number;
  /** Dni, w których istniejąca, inna wartość zostałaby zastąpiona. */
  overwrites: PreviewOverwrite[];
  /** Ile dni ma dane danego rodzaju. */
  fieldCounts: Record<PreviewField, number>;
  skipped: Partial<Record<GarminSkipReason | RejectReason | AppleHealthSkipReason | FitbitSkip["reason"], number>>;
  skippedTotal: number;
  /** Rekordy pominięte jako poza wiarygodnym zakresem (`HEALTH_LIMITS`), wg rodzaju pomiaru. Podzbiór `skipped.out_of_range`. */
  implausible: Partial<Record<PreviewField, number>>;
}

const KIND_FIELD: Partial<Record<HealthRecord["kind"], PreviewField>> = {
  weight: "weight_kg",
  sleep: "sleep_minutes",
  resting_hr: "resting_hr",
  hrv: "hrv_ms",
  steps: "steps",
  readiness: "readiness",
  mood: "mood",
  energy: "energy",
};
/** Plik Garmin → pomiar, którego wartość sprawdzamy zakresem (w `summaries` tylko tętno spoczynkowe). */
const GARMIN_FILE_FIELD: Record<GarminSkip["file"], PreviewField> = { sleep: "sleep_minutes", hrv: "hrv_ms", summaries: "resting_hr", biometrics: "weight_kg" };

const has = (v: number | null | undefined): v is number => v !== null && v !== undefined && Number.isFinite(v);

export function buildHealthImportPreview(
  records: readonly HealthRecord[],
  parseSkipped: ReadonlyArray<GarminSkip | FitbitSkip | { reason: AppleHealthSkipReason }>,
  existing: readonly WellnessRow[],
  skippedOverflow = 0,
): HealthImportPreview {
  const mapped = mapHealthRecords(records);
  const rows = [...mapped.wellness].sort((a, b) => a.day.localeCompare(b.day));
  const byDay = new Map(existing.map((r) => [r.day, r]));
  const fieldCounts = Object.fromEntries(FIELDS.map((f) => [f, 0])) as Record<PreviewField, number>;
  const overwrites: PreviewOverwrite[] = [];
  let newDays = 0;
  for (const row of rows) {
    const current = byDay.get(row.day);
    const changed: PreviewField[] = [];
    for (const f of FIELDS) {
      const incoming = row[f];
      if (!has(incoming)) continue;
      fieldCounts[f] += 1;
      const old = current?.[f];
      if (has(old) && old !== incoming) changed.push(f);
    }
    if (!current) newDays += 1;
    if (changed.length > 0) overwrites.push({ day: row.day, fields: changed });
  }
  const skipped: HealthImportPreview["skipped"] = {};
  for (const s of parseSkipped) skipped[s.reason] = (skipped[s.reason] ?? 0) + 1;
  for (const r of mapped.rejected) skipped[r.reason] = (skipped[r.reason] ?? 0) + 1;
  const implausible: HealthImportPreview["implausible"] = {};
  const bump = (f: PreviewField | undefined) => { if (f) implausible[f] = (implausible[f] ?? 0) + 1; };
  const kindByKey = new Map<string, HealthRecord["kind"]>();
  for (const r of records) {
    const k = `${r.source}:${r.id}`;
    if (!kindByKey.has(k)) kindByKey.set(k, r.kind);
  }
  for (const r of mapped.rejected) if (r.reason === "out_of_range") bump(KIND_FIELD[kindByKey.get(`${r.source}:${r.id}`) as HealthRecord["kind"]]);
  for (const s of parseSkipped) {
    if (s.reason !== "out_of_range") continue;
    if ("file" in s) bump(GARMIN_FILE_FIELD[s.file]);
    else if ("field" in s) bump(s.field);
  }
  return {
    rows,
    days: rows.length,
    from: rows[0]?.day ?? null,
    to: rows[rows.length - 1]?.day ?? null,
    newDays,
    overwrites,
    fieldCounts,
    skipped,
    skippedTotal: parseSkipped.length + skippedOverflow + mapped.rejected.length,
    implausible,
  };
}

/** Pliki Garmin → podgląd; jedyna droga parsowania to `parseGarminWellnessExport` + `mapHealthRecords`. */
export function previewGarminWellness(files: GarminWellnessFiles, existing: readonly WellnessRow[]): HealthImportPreview {
  const parsed = parseGarminWellnessExport(files);
  return buildHealthImportPreview(parsed.records, parsed.skipped, existing);
}

/** Wynik parsera Apple Health → podgląd (tylko dni z danymi wellness; treningi z eksportu tu nie są zapisywane). */
export function previewAppleHealth(parsed: Pick<AppleHealthParseResult, "records" | "skipped" | "skippedOverflow">, existing: readonly WellnessRow[]): HealthImportPreview {
  return buildHealthImportPreview(parsed.records, parsed.skipped, existing, parsed.skippedOverflow);
}

export interface GarminTextPreview {
  preview: HealthImportPreview;
  /** Files that were not valid JSON. */
  unreadable: string[];
  /** Valid JSON that is not a Garmin wellness file. */
  unrecognized: string[];
}

/** Raw text of picked Garmin files → one preview. Corrupt files are named, not fatal (the phone picks several files at once). */
export function previewGarminTexts(files: ReadonlyArray<{ name: string; text: string }>, existing: readonly WellnessRow[]): GarminTextPreview {
  const parsed: Array<{ name: string; json: unknown }> = [];
  const unreadable: string[] = [];
  for (const f of files) {
    try {
      parsed.push({ name: f.name, json: JSON.parse(f.text) as unknown });
    } catch {
      unreadable.push(f.name);
    }
  }
  const { grouped, unrecognized } = groupGarminFiles(parsed);
  return { preview: previewGarminWellness(grouped, existing), unreadable, unrecognized };
}

/** Measurements found in the file with the number of days, in a fixed order — exactly what `wellnessValuesFromRow` will save. */
export function previewedFields(preview: Pick<HealthImportPreview, "fieldCounts">): Array<{ field: PreviewField; days: number }> {
  return FIELDS.filter((f) => preview.fieldCounts[f] > 0).map((field) => ({ field, days: preview.fieldCounts[field] }));
}

/** Only the fields present in an imported row, ready for the wellness repo (never writes `null` over an existing value). */
export function wellnessValuesFromRow(row: ImportedWellnessRow): Partial<Record<PreviewField, number>> {
  const out: Partial<Record<PreviewField, number>> = {};
  for (const f of FIELDS) {
    const v = row[f];
    if (has(v)) out[f] = v;
  }
  return out;
}

export interface FitbitTextPreview {
  preview: HealthImportPreview;
  /** Files that were not valid JSON. */
  unreadable: string[];
  /** Valid JSON that is not a Fitbit Takeout file we read. */
  unrecognized: string[];
}

/** Raw text of picked Fitbit Takeout files → one preview (#2106). Corrupt files are named, not fatal. */
export function previewFitbitTexts(
  files: ReadonlyArray<{ name: string; text: string }>,
  existing: readonly WellnessRow[],
  weightUnit: "kg" | "lb" = "kg",
): FitbitTextPreview {
  const parsed: Array<{ name: string; json: unknown }> = [];
  const unreadable: string[] = [];
  for (const f of files) {
    try {
      parsed.push({ name: f.name, json: JSON.parse(f.text) as unknown });
    } catch {
      unreadable.push(f.name);
    }
  }
  const { grouped, unrecognized } = groupFitbitFiles(parsed);
  const result = parseFitbitTakeout(grouped as FitbitTakeoutFiles, weightUnit);
  return { preview: buildHealthImportPreview(result.records, result.skipped, existing), unreadable, unrecognized };
}

export interface CsvTextPreview {
  preview: HealthImportPreview;
  /** Set when the text is not the expected file (or is over the size limit); then the preview is empty. */
  problem: string | null;
  /** Body fat % per day — shown only, never saved (Withings). */
  bodyFatPct: Record<string, number>;
}

/** Withings `weight.csv` text → one preview. Row errors count as skipped rows. */
export function previewWithingsText(text: string, existing: readonly WellnessRow[]): CsvTextPreview {
  const r = parseWithingsWeightCsv(text);
  return { preview: buildHealthImportPreview(r.records, [], existing, r.rowErrors.length), problem: r.problem, bodyFatPct: r.bodyFatPct };
}

/** Oura daily sleep CSV text → one preview. Row errors count as skipped rows. */
export function previewOuraText(text: string, existing: readonly WellnessRow[]): CsvTextPreview {
  const r = parseOuraSleepCsv(text);
  return { preview: buildHealthImportPreview(r.records, [], existing, r.rowErrors.length), problem: r.problem, bodyFatPct: {} };
}

export interface WhoopTextPreview {
  preview: HealthImportPreview;
  /** Set when the text is not the expected file (or is over the size limit); then the preview is empty. */
  problem: string | null;
}

/** Whoop `physiological_cycles.csv` text → one preview. Row errors count as skipped rows. */
export function previewWhoopText(text: string, existing: readonly WellnessRow[]): WhoopTextPreview {
  const r = parseWhoopCyclesCsv(text);
  return { preview: buildHealthImportPreview(r.records, [], existing, r.rowErrors.length), problem: r.problem };
}
