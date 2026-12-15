// Wellness import from CSV (weight, sleep, resting HR, HRV by day): pure mapping, no I/O, nothing is written here.
// Scale apps and hand-kept spreadsheets export CSV; the result feeds the existing preview-and-confirm flow.
// Device exports (Oura, Withings, Fitbit) are recognised by their own column names and units (issue #2105).

import { warsawLocalDate } from "./activity-model";
import { detectDelimiter, norm, parseDay, parseNumber, splitRows } from "./csv-util";
import { isSamsungHealthCsv, mapSamsungHealthCsv } from "./samsung-health";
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

/** Which export the header looks like; `generic` = the plain Polish/English layout. */
export type WellnessCsvLayout = "generic" | "oura" | "withings" | "fitbit" | "samsung";

export interface WellnessCsvResult {
  records: HealthRecord[];
  errors: WellnessCsvRowError[];
  fileError: WellnessCsvFileError | null;
  delimiter: ";" | "," | "\t" | null;
  layout: WellnessCsvLayout;
  /** header names (as in the file) that Wydolni does not store; shown in the preview as skipped */
  ignoredColumns: string[];
}

type Field = "day" | "weight" | "sleep" | "restingHr" | "hrv";

// Order matters inside a list only for readability: the first header (left to right) matching any alias wins,
// except `day`, where the aliases are tried in this order (a sleep export has both a start and an end time —
// the night belongs to the day you wake up).
const ALIASES: Record<Field, readonly string[]> = {
  day: ["data", "dzien", "date", "day", "summary date", "end time", "end", "to"],
  weight: ["waga", "waga kg", "waga lb", "masa ciala", "weight", "weight kg", "weight lb", "weight lbs", "body weight"],
  sleep: [
    "sen", "sen h", "sen min", "czas snu", "sleep", "sleep h", "sleep hours", "sleep min", "sleep minutes", "sleep duration",
    // Oura (seconds), Fitbit (minutes), Withings (seconds)
    "total sleep duration", "total sleep duration s", "minutes asleep", "duration s", "total sleep time s",
  ],
  restingHr: [
    "tetno spoczynkowe", "tetno spoczynkowe bpm", "spoczynkowe tetno", "resting hr", "resting heart rate", "rhr", "resting hr bpm",
    "lowest heart rate", "lowest resting heart rate", "average resting heart rate", "resting heart rate bpm", "heart rate resting",
  ],
  hrv: ["hrv", "hrv ms", "zmiennosc rytmu serca", "average hrv", "average hrv ms", "hrv rmssd", "rmssd", "rmssd ms"],
};

/** Header signatures of device exports (normalised names). */
const LAYOUTS: Array<[Exclude<WellnessCsvLayout, "generic">, (headers: readonly string[]) => boolean]> = [
  ["oura", (h) => h.includes("summary date") || h.includes("total sleep duration") || h.includes("lowest heart rate") || h.includes("average hrv")],
  ["fitbit", (h) => h.includes("minutes asleep") || (h.includes("start time") && h.includes("end time")) || (h.includes("bmi") && h.includes("weight") && h.includes("fat"))],
  ["withings", (h) => h.some((x) => /\b(kg|s)$/.test(x) && /^(weight|fat mass|bone mass|muscle mass|light|deep|rem|awake|duration)\b/.test(x))],
];

/** Day cell → `YYYY-MM-DD`. A timestamp with a zone (`Z`, `+01:00`) is moved to the Warsaw day; a plain date or local time keeps its date. */
function parseDayCell(raw: string): string | null {
  const t = raw.trim().replace(/^"|"$/g, "");
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?\s*(?:Z|[+-]\d{2}:?\d{2})$/i.test(t)) {
    const iso = t.replace(" ", "T").replace(/([+-]\d{2})(\d{2})$/, "$1:$2").replace(/\s+/g, "");
    if (Number.isFinite(Date.parse(iso))) return warsawLocalDate(iso);
  }
  return parseDay(t);
}

/**
 * Sleep cell → minutes: "7:30", "7h 30", "7h30m", "7,5" (hours), or minutes when the header says so / the value is > 24,
 * or seconds when the header says so (Oura `total_sleep_duration`, Withings `duration (s)`).
 */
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
  const secondsColumn = /\bs$|seconds|\bsec\b|^total sleep duration$/.test(header);
  const minutesColumn = /\bmin\b|minutes/.test(header);
  const hoursColumn = /\bh\b|hours/.test(header);
  if (secondsColumn) return Math.round(n / 60);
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
    layout: "generic",
    ignoredColumns: [],
  });
  const body = text.replace(/^﻿/, "");
  if (body.trim() === "") return fail("empty");
  if (isSamsungHealthCsv(body)) {
    const samsung = mapSamsungHealthCsv(body);
    if (samsung.kind !== "weight" && samsung.kind !== "sleep") return { ...fail("no_value_columns", ","), layout: "samsung" };
    return {
      records: samsung.records,
      errors: samsung.badLines.map((line) => ({ line, reason: "bad_number" as const })),
      fileError: null,
      delimiter: ",",
      layout: "samsung",
      ignoredColumns: samsung.ignoredColumns,
    };
  }
  const delimiter = detectDelimiter(body.split(/\r\n|\n|\r/, 1)[0] ?? "");
  const rows = splitRows(body, delimiter);
  const header = rows[0];
  if (!header || header.every((h) => h.trim() === "")) return fail("no_header", delimiter);
  if (rows.length - 1 > WELLNESS_CSV_MAX_ROWS) return fail("too_many_rows", delimiter);

  const normalized = header.map(norm);
  const index: Partial<Record<Field, number>> = {};
  const taken = (pos: number) => Object.values(index).includes(pos);
  for (const alias of ALIASES.day) {
    const i = normalized.findIndex((h) => h === alias);
    if (i >= 0) {
      index.day = i;
      break;
    }
  }
  for (const field of ["weight", "sleep", "restingHr", "hrv"] as const) {
    const i = normalized.findIndex((h, pos) => ALIASES[field].includes(h) && !taken(pos));
    if (i >= 0) index[field] = i;
  }
  const layout = LAYOUTS.find(([, test]) => test(normalized))?.[0] ?? "generic";
  const used = new Set(Object.values(index));
  const ignoredColumns = header.map((h) => h.trim().replace(/^﻿/, "")).filter((h, pos) => h !== "" && !used.has(pos));
  if (index.day === undefined) return fail("no_day_column", delimiter);
  if (index.weight === undefined && index.sleep === undefined && index.restingHr === undefined && index.hrv === undefined) {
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
    const day = parseDayCell(cell(r, "day"));
    if (day === null) {
      errors.push({ line, reason: "bad_day", column: "day" });
      continue;
    }
    const at = `${day}T10:00:00Z`;
    const next: HealthRecord[] = [];
    const rowErrors: WellnessCsvRowError[] = [];
    const numeric = (field: "weight" | "restingHr" | "hrv", range: { min: number; max: number }, toKg = 1): number | null => {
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
  return { records, errors, fileError: null, delimiter, layout, ignoredColumns };
}

export interface WellnessCsvPreview {
  preview: HealthImportPreview;
  errors: WellnessCsvRowError[];
  fileError: WellnessCsvFileError | null;
  layout: WellnessCsvLayout;
  ignoredColumns: string[];
}

/** CSV text → preview with overwrites against the user's existing days. */
export function previewWellnessCsv(text: string, existing: readonly WellnessRow[]): WellnessCsvPreview {
  const mapped = mapWellnessCsv(text);
  return {
    preview: buildHealthImportPreview(mapped.records, [], existing),
    errors: mapped.errors,
    fileError: mapped.fileError,
    layout: mapped.layout,
    ignoredColumns: mapped.ignoredColumns,
  };
}

export const WELLNESS_CSV_HEADER = ["data", "waga kg", "sen h", "tętno spoczynkowe bpm", "HRV ms"] as const;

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
    const cells = [decimal(r.weight_kg, 2), sleepHm(r.sleep_minutes), decimal(r.resting_hr, 0), decimal(r.hrv_ms, 0)];
    if (cells.every((c) => c === "")) continue;
    lines.push([r.day, ...cells].join(";"));
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
