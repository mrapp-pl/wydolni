// Wellness import from CSV (weight, sleep, resting HR, HRV, steps by day): pure mapping, no I/O, nothing is written here.
// Scale apps and hand-kept spreadsheets export CSV; the result feeds the existing preview-and-confirm flow.

import { detectDelimiter, norm, parseDay, parseNumber, splitRows } from "./csv-util";
import { HEALTH_LIMITS, type HealthRecord } from "./health-import";
import { buildHealthImportPreview, type HealthImportPreview } from "./health-import-preview";
import { type WellnessRow } from "./wellness";

export const WELLNESS_CSV_MAX_ROWS = 20000;
const LB_TO_KG = 0.45359237;
const SOURCE = "csv_import";

export type WellnessCsvErrorReason = "bad_day" | "bad_number" | "out_of_range" | "no_values";

export interface WellnessCsvRowError {
  /** row number in the file, header counted as 1 */
  line: number;
  reason: WellnessCsvErrorReason;
  column?: string;
}

export type WellnessCsvFileError = "empty" | "no_header" | "no_day_column" | "no_value_columns" | "too_many_rows";

export interface WellnessCsvResult {
  records: HealthRecord[];
  errors: WellnessCsvRowError[];
  fileError: WellnessCsvFileError | null;
  delimiter: ";" | "," | "\t" | null;
}

type Field = "day" | "weight" | "sleep" | "restingHr" | "hrv" | "steps" | "readiness";

const ALIASES: Record<Field, readonly string[]> = {
  day: ["data", "dzien", "date", "day"],
  weight: ["waga", "waga kg", "waga lb", "masa ciala", "weight", "weight kg", "weight lb", "weight lbs", "body weight"],
  sleep: ["sen", "sen h", "sen min", "czas snu", "sleep", "sleep h", "sleep hours", "sleep min", "sleep minutes", "sleep duration"],
  restingHr: ["tetno spoczynkowe", "tetno spoczynkowe bpm", "spoczynkowe tetno", "resting hr", "resting heart rate", "rhr", "resting hr bpm"],
  hrv: ["hrv", "hrv ms", "zmiennosc rytmu serca"],
  steps: ["kroki", "liczba krokow", "steps", "step count", "daily steps"],
  // header names are compared after `norm` (no diacritics, punctuation → spaces): "Gotowość (1–10)" → "gotowosc 1 10"
  readiness: ["gotowosc", "gotowosc 1 10", "readiness", "readiness 1 10"],
};

/** Sleep cell → minutes: "7:30", "7h 30", "7h30m", "7,5" (hours), or minutes when the header says so / the value is > 24. */
function parseSleepMinutes(raw: string, header: string): number | null | "bad" {
  const t = raw.trim().toLowerCase();
  if (t === "") return null;
  const hm = /^(\d{1,2})\s*(?::|h|g)\s*(\d{1,2})?\s*(?:m|min)?$/.exec(t);
  if (hm) {
    const mins = hm[2] === undefined ? 0 : Number(hm[2]);
    return mins < 60 ? Number(hm[1]) * 60 + mins : "bad";
  }
  const n = parseNumber(t.replace(/\s*(h|g|min|m)$/, ""));
  if (n === null) return null;
  if (!Number.isFinite(n) || n < 0) return "bad";
  const minutesColumn = /\bmin\b|minutes/.test(header);
  const hoursColumn = /\bh\b|hours/.test(header);
  if (minutesColumn || (!hoursColumn && n > 24)) return Math.round(n);
  return Math.round(n * 60);
}

const inRange = (v: number, r: { min: number; max: number }) => v >= r.min && v <= r.max;

/** Maps a wellness CSV to neutral health records. Bad rows are skipped and reported by line; nothing is saved. */
export function mapWellnessCsv(text: string): WellnessCsvResult {
  const fail = (fileError: WellnessCsvFileError, delimiter: WellnessCsvResult["delimiter"] = null): WellnessCsvResult => ({
    records: [],
    errors: [],
    fileError,
    delimiter,
  });
  const body = text.replace(/^﻿/, "");
  if (body.trim() === "") return fail("empty");
  const delimiter = detectDelimiter(body.split(/\r\n|\n|\r/, 1)[0] ?? "");
  const rows = splitRows(body, delimiter);
  const header = rows[0];
  if (!header || header.every((h) => h.trim() === "")) return fail("no_header", delimiter);
  if (rows.length - 1 > WELLNESS_CSV_MAX_ROWS) return fail("too_many_rows", delimiter);

  const normalized = header.map(norm);
  const index: Partial<Record<Field, number>> = {};
  for (const field of Object.keys(ALIASES) as Field[]) {
    const i = normalized.findIndex((h, pos) => ALIASES[field].includes(h) && !Object.values(index).includes(pos));
    if (i >= 0) index[field] = i;
  }
  if (index.day === undefined) return fail("no_day_column", delimiter);
  if (index.weight === undefined && index.sleep === undefined && index.restingHr === undefined && index.hrv === undefined && index.steps === undefined && index.readiness === undefined) {
    return fail("no_value_columns", delimiter);
  }
  const weightUnit: "kg" | "lb" = /\blbs?\b/.test(normalized[index.weight ?? -1] ?? "") ? "lb" : "kg";
  const sleepHeader = normalized[index.sleep ?? -1] ?? "";

  const records: HealthRecord[] = [];
  const errors: WellnessCsvRowError[] = [];
  const cell = (r: string[], field: Field): string => (index[field] === undefined ? "" : (r[index[field] as number] ?? ""));
  const cleanNumber = (raw: string) => parseNumber(raw.replace(/(kg|lbs?|bpm|ms)$/i, "").trim());

  for (let n = 1; n < rows.length; n++) {
    const r = rows[n] as string[];
    if (r.every((c) => c.trim() === "")) continue;
    const line = n + 1;
    const day = parseDay(cell(r, "day"));
    if (day === null) {
      errors.push({ line, reason: "bad_day", column: "day" });
      continue;
    }
    const at = `${day}T10:00:00Z`;
    const next: HealthRecord[] = [];
    const rowErrors: WellnessCsvRowError[] = [];
    const numeric = (field: "weight" | "restingHr" | "hrv" | "steps" | "readiness", range: { min: number; max: number }, toKg = 1): number | null => {
      const v = cleanNumber(cell(r, field));
      if (v === null) return null;
      if (!Number.isFinite(v)) {
        rowErrors.push({ line, reason: "bad_number", column: field });
        return null;
      }
      const value = v * toKg;
      if (!inRange(value, range)) {
        rowErrors.push({ line, reason: "out_of_range", column: field });
        return null;
      }
      return v;
    };
    const w = numeric("weight", HEALTH_LIMITS.weightKg, weightUnit === "lb" ? LB_TO_KG : 1);
    if (w !== null) next.push({ kind: "weight", source: SOURCE, id: `csv:${line}:weight`, at, value: w, unit: weightUnit });
    const rhr = numeric("restingHr", HEALTH_LIMITS.restingHr);
    if (rhr !== null) next.push({ kind: "resting_hr", source: SOURCE, id: `csv:${line}:rhr`, at, bpm: rhr });
    const hrv = numeric("hrv", HEALTH_LIMITS.hrvMs);
    if (hrv !== null) next.push({ kind: "hrv", source: SOURCE, id: `csv:${line}:hrv`, at, ms: hrv });
    // Daily step total (#2233): one record per day, the same limits as the other importers.
    const steps = numeric("steps", HEALTH_LIMITS.stepsPerRecord);
    if (steps !== null) next.push({ kind: "steps", source: SOURCE, id: `csv:${line}:steps`, start: at, end: at, count: steps });
    // Self-rated readiness 1–10 (#2235): the wellness form's own scale.
    const readiness = numeric("readiness", HEALTH_LIMITS.readiness);
    if (readiness !== null) next.push({ kind: "readiness", source: SOURCE, id: `csv:${line}:readiness`, at, value: readiness });
    const sleep = parseSleepMinutes(cell(r, "sleep"), sleepHeader);
    if (sleep === "bad") rowErrors.push({ line, reason: "bad_number", column: "sleep" });
    else if (sleep !== null) {
      if (!inRange(sleep, HEALTH_LIMITS.sleepMinutesPerSession)) rowErrors.push({ line, reason: "out_of_range", column: "sleep" });
      else next.push({ kind: "sleep", source: SOURCE, id: `csv:${line}:sleep`, start: new Date(Date.parse(at) - sleep * 60_000).toISOString(), end: at });
    }
    errors.push(...rowErrors);
    if (next.length === 0 && rowErrors.length === 0) errors.push({ line, reason: "no_values" });
    records.push(...next);
  }
  return { records, errors, fileError: null, delimiter };
}

export interface WellnessCsvPreview {
  preview: HealthImportPreview;
  errors: WellnessCsvRowError[];
  fileError: WellnessCsvFileError | null;
}

/** CSV text → preview with overwrites against the user's existing days. */
export function previewWellnessCsv(text: string, existing: readonly WellnessRow[]): WellnessCsvPreview {
  const mapped = mapWellnessCsv(text);
  return { preview: buildHealthImportPreview(mapped.records, [], existing), errors: mapped.errors, fileError: mapped.fileError };
}

export const WELLNESS_CSV_HEADER = ["data", "waga kg", "sen h", "tętno spoczynkowe bpm", "HRV ms", "kroki", "gotowość 1–10"] as const;

const has = (v: number | null | undefined): v is number => v !== null && v !== undefined && Number.isFinite(v);
const decimal = (v: number | null | undefined, digits: number): string =>
  has(v) ? String(Number(v.toFixed(digits))).replace(".", ",") : "";
const sleepHm = (minutes: number | null | undefined): string => {
  if (!has(minutes) || minutes < 0) return "";
  const total = Math.round(minutes);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

/** Inverse of `mapWellnessCsv`: the user's own wellness days as a CSV (";", decimal comma, BOM) that re-imports without changes. Days with no exported value are skipped; oldest first. */
export function wellnessToCsv(rows: readonly WellnessRow[]): string {
  const lines = [WELLNESS_CSV_HEADER.join(";")];
  const sorted = rows.slice().sort((a, b) => a.day.localeCompare(b.day));
  for (const r of sorted) {
    const cells = [decimal(r.weight_kg, 2), sleepHm(r.sleep_minutes), decimal(r.resting_hr, 0), decimal(r.hrv_ms, 0), decimal(r.steps, 0), decimal(r.readiness, 0)];
    if (cells.every((c) => c === "")) continue;
    lines.push([r.day, ...cells].join(";"));
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
