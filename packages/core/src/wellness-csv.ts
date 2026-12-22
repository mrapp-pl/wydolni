// Wellness import from CSV (weight, sleep, resting HR, HRV, steps and the daily self-ratings by day): pure mapping, no I/O, nothing is written here.
// Scale apps and hand-kept spreadsheets export CSV; the result feeds the existing preview-and-confirm flow.
// Device exports (Oura, Withings, Fitbit) are recognised by their own column names and units (issue #2105).

import { warsawDateTimeToIso, warsawLocalDate } from "./activity-model";
import { detectDelimiter, norm, parseDay, parseNumber, splitRows } from "./csv-util";
import { isSamsungHealthCsv, mapSamsungHealthCsv } from "./samsung-health";
import { HEALTH_LIMITS, type HealthRecord, type RatingKind } from "./health-import";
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
  /** the weight column has no unit and the layout writes the account's unit (Fitbit): ask the user kg / lb */
  needsWeightUnit: boolean;
}

export interface WellnessCsvOptions {
  /** unit of a weight column whose header does not say (Fitbit writes the account's unit); default kg */
  weightUnit?: "kg" | "lb";
}

type Field = "day" | "weight" | "sleep" | "restingHr" | "hrv" | "steps" | RatingKind;
const VALUE_FIELDS = ["weight", "sleep", "restingHr", "hrv", "steps", "readiness", "sleep_quality", "mood", "energy"] as const satisfies readonly Field[];
const RATINGS = ["readiness", "sleep_quality", "mood", "energy"] as const satisfies readonly RatingKind[];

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
  steps: ["kroki", "liczba krokow", "steps", "step count", "daily steps"],
  // Headers are compared after `norm`: "Gotowość (1–10)" → "gotowosc 1 10".
  readiness: ["gotowosc", "gotowosc 1 10", "readiness", "readiness 1 10"],
  // A bare English "Sleep quality" is left out on purpose: sleep apps write it as a percentage, not as a 1–5 rating.
  sleep_quality: ["jakosc snu", "jakosc snu 1 5", "sleep quality 1 5"],
  mood: ["nastroj", "nastroj 1 5", "mood", "mood 1 5"],
  energy: ["energia", "energia 1 5", "energy", "energy 1 5"],
};

/** Header signatures of device exports (normalised names). */
const LAYOUTS: Array<[Exclude<WellnessCsvLayout, "generic">, (headers: readonly string[]) => boolean]> = [
  ["oura", (h) => h.includes("summary date") || h.includes("total sleep duration") || h.includes("lowest heart rate") || h.includes("average hrv")],
  ["fitbit", (h) => h.includes("minutes asleep") || (h.includes("start time") && h.includes("end time")) || (h.includes("bmi") && h.includes("weight") && h.includes("fat"))],
  ["withings", (h) => h.some((x) => /\b(kg|s)$/.test(x) && /^(weight|fat mass|bone mass|muscle mass|light|deep|rem|awake|duration)\b/.test(x))],
];

type DashOrder = "mdy" | "dmy";

/** `11:05PM`, `6:50 AM`, `23:05`, `23:05:10` → `HH:MM` (24 h) or null. */
function clock(raw: string | undefined): string | null {
  if (!raw) return null;
  const m = /^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*([AaPp][Mm])?$/.exec(raw.trim());
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2]);
  if (m[3]) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (/p/i.test(m[3]) ? 12 : 0);
  }
  return h <= 23 && min <= 59 ? `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}` : null;
}

/**
 * Day cell → day (`YYYY-MM-DD`) and, when the cell carries a time, the instant (UTC ISO). A timestamp with a zone
 * (`Z`, `+01:00`) goes to the Warsaw day; a local time (`2026-12-02 6:50AM`) is read as Warsaw time. Dashed dates
 * follow `dash` (day-first by default, month-first in Fitbit's export; see `dashOrderOf`).
 */
function parseDateTimeCell(raw: string, dash: DashOrder): { day: string; iso: string | null } | null {
  const t = raw.trim().replace(/^"|"$/g, "");
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?\s*(?:Z|[+-]\d{2}:?\d{2})$/i.test(t)) {
    const iso = t.replace(" ", "T").replace(/([+-]\d{2})(\d{2})$/, "$1:$2").replace(/\s+/g, "");
    if (Number.isFinite(Date.parse(iso))) return { day: warsawLocalDate(iso), iso: new Date(Date.parse(iso)).toISOString() };
  }
  const [datePart, ...rest] = t.split(/[ T]+/);
  const tail = rest.join(" ");
  let time = rest.length > 0 ? clock(tail) : null;
  let utc = false;
  if (rest.length > 0 && time === null) {
    // `2026-12-02 00:00:00 UTC`: a time with a zone word; anything else after an ISO date is ignored as before
    const zoned = /^(\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?)\s*(?:UTC|GMT)$/i.exec(tail);
    if (zoned) {
      time = clock(zoned[1]);
      utc = time !== null;
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart ?? "")) return null;
  }
  let day: string | null = null;
  const dashed = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(datePart ?? "");
  if (dashed) {
    const [a, b, y] = [Number(dashed[1]), Number(dashed[2]), dashed[3]!];
    const [mo, d] = dash === "mdy" ? [a, b] : [b, a];
    const iso = `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    day = parseDay(iso);
  } else day = parseDay(datePart ?? "");
  if (day === null) return null;
  if (time && utc) {
    const iso = new Date(`${day}T${time}:00Z`).toISOString();
    return { day, iso };
  }
  return { day, iso: time ? warsawDateTimeToIso(day, time) : null };
}

/**
 * Dashed dates (`05-12-2026`) are day-first, as in Polish sheets — except in Fitbit's export, which writes them
 * month-first. The file itself overrides that when a number above 12 shows which position is the day.
 */
function dashOrderOf(cells: readonly string[], layout: WellnessCsvLayout): DashOrder {
  for (const c of cells) {
    const m = /^"?(\d{1,2})-(\d{1,2})-\d{4}/.exec(c.trim());
    if (m && Number(m[1]) > 12) return "dmy";
    if (m && Number(m[2]) > 12) return "mdy";
  }
  return layout === "fitbit" ? "mdy" : "dmy";
}

/** A lone word on its own line (`Body`, `Sleep`) starts a section in Fitbit's own CSV export. */
const SECTION_LINE = /^\s*"?[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż][A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż ]{1,30}"?\s*$/;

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

/** Whole count: "10500", "10 500", and "10,500" / "10.500" with a thousands separator (Fitbit). NaN = not a whole number. */
function parseCount(raw: string): number | null {
  const t = raw.trim().replace(/\s/g, "");
  if (t === "") return null;
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) return Number(t.replace(/[.,]/g, ""));
  return /^\d+([.,]0+)?$/.test(t) ? Math.trunc(Number(t.replace(",", "."))) : Number.NaN;
}

const inRange = (v: number, r: { min: number; max: number }) => v >= r.min && v <= r.max;

/** Maps a wellness CSV to neutral health records. Bad rows are skipped and reported by line; nothing is saved. */
export function mapWellnessCsv(text: string, options: WellnessCsvOptions = {}): WellnessCsvResult {
  const body = text.replace(/^\uFEFF/, "");
  const lines = body.split(/\r\n|\n|\r/);
  const firstUsed = lines.findIndex((l) => l.trim() !== "");
  if (firstUsed >= 0 && isSectionStart(lines, firstUsed) && !isSamsungHealthCsv(body)) return mapSections(lines, options);
  return mapTable(body, options);
}

/** A lone word line followed by a header row with a delimiter. */
function isSectionStart(lines: readonly string[], i: number): boolean {
  if (!SECTION_LINE.test(lines[i] ?? "")) return false;
  const next = lines.slice(i + 1).find((l) => l.trim() !== "");
  return next !== undefined && /[,;\t]/.test(next);
}

/** Fitbit's own export: `Body` / `Sleep` / … sections, each with its own header. Unknown sections are ignored. */
function mapSections(lines: readonly string[], options: WellnessCsvOptions): WellnessCsvResult {
  const starts = lines.map((_, i) => (isSectionStart(lines, i) ? i : -1)).filter((i) => i >= 0);
  const parts = starts.map((start, k) => ({ start, text: lines.slice(start + 1, starts[k + 1] ?? lines.length).join("\n") }));
  const results = parts.map((p) => ({ start: p.start, r: mapTable(p.text, options) })).filter((x) => x.r.fileError === null);
  if (results.length === 0) {
    const first = mapTable(parts[0]?.text ?? "", options);
    return { ...first, fileError: first.fileError ?? "no_value_columns" };
  }
  return {
    records: results.flatMap((x) => x.r.records.map((rec) => ({ ...rec, id: `s${x.start}:${rec.id}` }))),
    // line numbers in the whole file: section title line + 1 is the section's header line
    errors: results.flatMap((x) => x.r.errors.map((e) => ({ ...e, line: e.line + x.start + 1 }))),
    fileError: null,
    delimiter: results[0]!.r.delimiter,
    layout: results.find((x) => x.r.layout !== "generic")?.r.layout ?? "generic",
    ignoredColumns: [...new Set(results.flatMap((x) => x.r.ignoredColumns))],
    needsWeightUnit: results.some((x) => x.r.needsWeightUnit),
  };
}

function mapTable(text: string, options: WellnessCsvOptions): WellnessCsvResult {
  const fail = (fileError: WellnessCsvFileError, delimiter: WellnessCsvResult["delimiter"] = null): WellnessCsvResult => ({
    records: [],
    errors: [],
    fileError,
    delimiter,
    layout: "generic",
    ignoredColumns: [],
    needsWeightUnit: false,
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
      needsWeightUnit: false,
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
  for (const field of VALUE_FIELDS) {
    const i = normalized.findIndex((h, pos) => ALIASES[field].includes(h) && !taken(pos));
    if (i >= 0) index[field] = i;
  }
  const layout = LAYOUTS.find(([, test]) => test(normalized))?.[0] ?? "generic";
  const used = new Set(Object.values(index));
  const ignoredColumns = header.map((h) => h.trim().replace(/^﻿/, "")).filter((h, pos) => h !== "" && !used.has(pos));
  if (index.day === undefined) return fail("no_day_column", delimiter);
  if (VALUE_FIELDS.every((f) => index[f] === undefined)) return fail("no_value_columns", delimiter);
  const weightHeader = normalized[index.weight ?? -1] ?? "";
  const headerUnit: "kg" | "lb" | null = /\blbs?\b/.test(weightHeader) ? "lb" : /\bkg\b/.test(weightHeader) ? "kg" : null;
  // Fitbit writes a bare "Weight" in the unit set on the account — the file does not say which
  const needsWeightUnit = layout === "fitbit" && index.weight !== undefined && headerUnit === null;
  const weightUnit: "kg" | "lb" = headerUnit ?? options.weightUnit ?? "kg";
  const dash = dashOrderOf(rows.slice(1).map((r) => r[index.day as number] ?? ""), layout);
  const sleepHeader = normalized[index.sleep ?? -1] ?? "";

  // The app's own export and hand-kept sheets keep the typed precision; device exports are rounded like other device data.
  const exact = layout === "generic";

  const records: HealthRecord[] = [];
  const errors: WellnessCsvRowError[] = [];
  const dailySteps = new Map<string, HealthRecord>();
  const cell = (r: string[], field: Field): string => (index[field] === undefined ? "" : (r[index[field] as number] ?? ""));
  const cleanNumber = (raw: string) => parseNumber(raw.replace(/(kg|lbs?|bpm|ms)$/i, "").trim());

  for (let n = 1; n < rows.length; n++) {
    const r = rows[n] as string[];
    if (r.every((c) => c.trim() === "")) continue;
    const line = n + 1;
    const when = parseDateTimeCell(cell(r, "day"), dash);
    if (when === null) {
      errors.push({ line, reason: "bad_day", column: "day" });
      continue;
    }
    const day = when.day;
    const at = `${day}T10:00:00Z`;
    const next: HealthRecord[] = [];
    const rowErrors: WellnessCsvRowError[] = [];
    const numeric = (field: Exclude<Field, "day" | "sleep">, range: { min: number; max: number }, toKg = 1): number | null => {
      const v = field === "steps" ? parseCount(cell(r, field)) : cleanNumber(cell(r, field));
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
    if (w !== null) next.push({ kind: "weight", source: SOURCE, id: `csv:${line}:weight`, at, value: w, unit: weightUnit, ...(exact && weightUnit === "kg" ? { exact } : {}) });
    const rhr = numeric("restingHr", HEALTH_LIMITS.restingHr);
    if (rhr !== null) next.push({ kind: "resting_hr", source: SOURCE, id: `csv:${line}:rhr`, at, bpm: rhr });
    const hrv = numeric("hrv", HEALTH_LIMITS.hrvMs);
    if (hrv !== null) next.push({ kind: "hrv", source: SOURCE, id: `csv:${line}:hrv`, at, ms: hrv, ...(exact ? { exact } : {}) });
    const steps = numeric("steps", HEALTH_LIMITS.stepsPerRecord);
    if (steps !== null) {
      const record: HealthRecord = { kind: "steps", source: SOURCE, id: `csv:${line}:steps`, start: at, end: at, count: steps };
      // Rows with a time add up to the day; a daily total repeated for the same day replaces the earlier one.
      if (when.iso !== null) next.push(record);
      else dailySteps.set(day, record);
    }
    for (const field of RATINGS) {
      const value = numeric(field, field === "readiness" ? HEALTH_LIMITS.readiness : HEALTH_LIMITS.rating);
      if (value !== null) next.push({ kind: field, source: SOURCE, id: `csv:${line}:${field}`, at, value });
    }
    const sleep = parseSleepMinutes(cell(r, "sleep"), sleepHeader);
    if (sleep === "bad") rowErrors.push({ line, reason: "bad_number", column: "sleep" });
    else if (sleep !== null) {
      if (!inRange(sleep, HEALTH_LIMITS.sleepMinutesPerSession)) rowErrors.push({ line, reason: "out_of_range", column: "sleep" });
      else {
        // A session row (Fitbit, Withings: the day column is the end time) keeps its real end, so two sessions of one
        // night add up. A daily summary row (date only) ends at a fixed hour, so a repeated day keeps one value.
        const end = when.iso ?? at;
        next.push({ kind: "sleep", source: SOURCE, id: `csv:${line}:sleep`, start: new Date(Date.parse(end) - sleep * 60_000).toISOString(), end });
      }
    }
    errors.push(...rowErrors);
    if (next.length === 0 && steps === null && rowErrors.length === 0) errors.push({ line, reason: "no_values" });
    records.push(...next);
  }
  records.push(...dailySteps.values());
  return { records, errors, fileError: null, delimiter, layout, ignoredColumns, needsWeightUnit };
}

export interface WellnessCsvPreview {
  preview: HealthImportPreview;
  errors: WellnessCsvRowError[];
  fileError: WellnessCsvFileError | null;
  layout: WellnessCsvLayout;
  ignoredColumns: string[];
  needsWeightUnit: boolean;
}

/** CSV text → preview with overwrites against the user's existing days. */
export function previewWellnessCsv(text: string, existing: readonly WellnessRow[], options: WellnessCsvOptions = {}): WellnessCsvPreview {
  const mapped = mapWellnessCsv(text, options);
  return {
    preview: buildHealthImportPreview(mapped.records, [], existing),
    errors: mapped.errors,
    fileError: mapped.fileError,
    layout: mapped.layout,
    ignoredColumns: mapped.ignoredColumns,
    needsWeightUnit: mapped.needsWeightUnit,
  };
}

export const WELLNESS_CSV_HEADER = [
  "data", "waga kg", "sen h", "tętno spoczynkowe bpm", "HRV ms", "kroki", "gotowość 1–10", "jakość snu 1–5", "nastrój 1–5", "energia 1–5",
] as const;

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
    const cells = [
      decimal(r.weight_kg, 2),
      sleepHm(r.sleep_minutes),
      decimal(r.resting_hr, 0),
      decimal(r.hrv_ms, 1),
      decimal(r.steps, 0),
      ...RATINGS.map((f) => decimal(r[f], 0)),
    ];
    if (cells.every((c) => c === "")) continue;
    lines.push([r.day, ...cells].join(";"));
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
