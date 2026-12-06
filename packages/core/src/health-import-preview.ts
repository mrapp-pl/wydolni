// Podgląd importu zdrowotnego przed zapisem: ile dni, jaki zakres, co pominięto i które istniejące dni zostałyby nadpisane.
// Czysta logika (bez sieci i bez zapisu) — wspólna dla plików Garmin i, później, Apple Health / Health Connect.

import { type GarminSkip, type GarminSkipReason, type GarminWellnessFiles, parseGarminWellnessExport } from "./garmin-wellness";
import { type HealthRecord, type ImportedWellnessRow, type RejectReason, mapHealthRecords } from "./health-import";
import { type WellnessRow } from "./wellness";

export type GarminFileKind = "sleep" | "summaries" | "hrv";

/** Rodzaj pliku wellness z eksportu Garmin po nazwie (ścieżka w archiwum też działa). Nieznany = null. */
export function classifyGarminFile(name: string): GarminFileKind | null {
  const base = (name.split(/[\\/]/).pop() ?? name).toLowerCase();
  if (!base.endsWith(".json")) return null;
  if (base.includes("sleepdata")) return "sleep";
  if (base.includes("healthstatusdata")) return "hrv";
  if (base.startsWith("udsfile")) return "summaries";
  return null;
}

/** Zawartości plików (już sparsowany JSON) pogrupowane wg rodzaju. */
export function groupGarminFiles(files: ReadonlyArray<{ name: string; json: unknown }>): { grouped: GarminWellnessFiles; unrecognized: string[] } {
  const buckets: Record<GarminFileKind, unknown[]> = { sleep: [], summaries: [], hrv: [] };
  const unrecognized: string[] = [];
  for (const f of files) {
    const kind = classifyGarminFile(f.name);
    if (!kind) { unrecognized.push(f.name); continue; }
    buckets[kind].push(f.json);
  }
  const grouped: GarminWellnessFiles = {};
  for (const kind of ["sleep", "summaries", "hrv"] as const) if (buckets[kind].length > 0) grouped[kind] = buckets[kind].flat();
  return { grouped, unrecognized };
}

export type PreviewField = "weight_kg" | "sleep_minutes" | "resting_hr" | "hrv_ms" | "steps";
const FIELDS: PreviewField[] = ["weight_kg", "sleep_minutes", "resting_hr", "hrv_ms", "steps"];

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
  skipped: Partial<Record<GarminSkipReason | RejectReason, number>>;
  skippedTotal: number;
}

const has = (v: number | null | undefined): v is number => v !== null && v !== undefined && Number.isFinite(v);

export function buildHealthImportPreview(
  records: readonly HealthRecord[],
  parseSkipped: readonly GarminSkip[],
  existing: readonly WellnessRow[],
): HealthImportPreview {
  const mapped = mapHealthRecords(records);
  const rows = [...mapped.wellness].sort((a, b) => a.day.localeCompare(b.day));
  const byDay = new Map(existing.map((r) => [r.day, r]));
  const fieldCounts: Record<PreviewField, number> = { weight_kg: 0, sleep_minutes: 0, resting_hr: 0, hrv_ms: 0, steps: 0 };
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
  return {
    rows,
    days: rows.length,
    from: rows[0]?.day ?? null,
    to: rows[rows.length - 1]?.day ?? null,
    newDays,
    overwrites,
    fieldCounts,
    skipped,
    skippedTotal: parseSkipped.length + mapped.rejected.length,
  };
}

/** Pliki Garmin → podgląd; jedyna droga parsowania to `parseGarminWellnessExport` + `mapHealthRecords`. */
export function previewGarminWellness(files: GarminWellnessFiles, existing: readonly WellnessRow[]): HealthImportPreview {
  const parsed = parseGarminWellnessExport(files);
  return buildHealthImportPreview(parsed.records, parsed.skipped, existing);
}
