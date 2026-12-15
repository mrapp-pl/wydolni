// Zepp / Amazfit (also Mi Fit / Zepp Life) data export → neutral `HealthRecord[]` (issue #2167). Pure mapping: gets the
// text of the CSV files from the export ZIP, no network, no account. Sleep, resting heart rate and weight only — the
// fields Wydolni already stores. Range checks stay in `mapHealthRecords`; this file only reads the layouts.
// Source tag: `csv_import` (an existing value of `wellness_days.source`, so no new column value is needed).
// Not re-exported from the package index: import from "@wydolni/core/zepp-export".
import { detectDelimiter, norm, parseDay, splitRows } from "./csv-util";
import type { GarminSkipReason } from "./garmin-wellness";
import type { HealthRecord } from "./health-import";
import { buildHealthImportPreview, type HealthImportPreview } from "./health-import-preview";
import type { WellnessRow } from "./wellness";

const SRC = "csv_import";
/** Upper bound of rows read per file (a full export holds years of per-minute heart rate). */
const MAX_ROWS = 500_000;

export type ZeppFileKind = "sleep" | "heartRate" | "body";

/** Kind of a file from the export by its path: `SLEEP/…`, `HEARTRATE_AUTO/…`, `BODY/…` (or the same word in the name). */
export function classifyZeppFile(path: string): ZeppFileKind | null {
  const p = path.toUpperCase();
  if (!p.endsWith(".CSV")) return null;
  if (/(^|[\\/_])SLEEP/.test(p)) return "sleep";
  if (/(^|[\\/_])HEARTRATE_AUTO/.test(p)) return "heartRate";
  if (/(^|[\\/_])BODY/.test(p)) return "body";
  return null;
}

export interface ZeppSkip {
  file: ZeppFileKind;
  reason: Extract<GarminSkipReason, "missing_date" | "missing_time" | "bad_range" | "duplicate">;
}

export interface ZeppParseResult {
  records: HealthRecord[];
  skipped: ZeppSkip[];
  /** files that are not part of the Zepp layout (or have no known header) */
  unrecognized: string[];
}

/** Rules of the resting-HR estimate from the automatic heart-rate samples. */
export const ZEPP_RESTING_HR = {
  /** night window, local hours [from, to) */
  fromHour: 0,
  toHour: 7,
  /** samples are grouped in buckets of this many minutes… */
  bucketMinutes: 30,
  /** …and a bucket needs this many samples to count */
  minSamples: 3,
} as const;

const num = (raw: string | undefined): number | null => {
  if (raw === undefined) return null;
  const t = raw.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

/** Epoch seconds/milliseconds or "YYYY-MM-DD HH:MM(:SS)" (with or without a zone; without = UTC as in the export). */
function toIso(raw: string | undefined): string | null {
  if (raw === undefined) return null;
  const t = raw.trim();
  if (/^\d{9,13}$/.test(t)) {
    const n = Number(t);
    const d = new Date(n < 1e11 ? n * 1000 : n);
    return Number.isFinite(d.getTime()) ? d.toISOString() : null;
  }
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)(\.\d+)?\s*(Z|[+-]\d{2}:?\d{2})?$/.exec(t);
  if (!m) return null;
  const zone = m[4] ? (m[4] === "Z" ? "Z" : m[4].replace(/^([+-]\d{2})(\d{2})$/, "$1:$2")) : "Z";
  const ms = Date.parse(`${m[1]}T${m[2]}${zone}`);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

/** Header row → column index by normalised name; the file is read only when every `required` column is present. */
function table(text: string, required: readonly string[]): { rows: string[][]; col: (name: string) => number } | null {
  const firstLine = text.replace(/^﻿/, "").split(/\r?\n/, 1)[0] ?? "";
  const all = splitRows(text.replace(/^﻿/, ""), detectDelimiter(firstLine));
  const header = (all[0] ?? []).map((h) => norm(h).replace(/ /g, ""));
  const col = (name: string) => header.indexOf(name.toLowerCase());
  if (required.some((r) => col(r) === -1)) return null;
  return { rows: all.slice(1, MAX_ROWS + 1).filter((r) => r.some((c) => c.trim() !== "")), col };
}

const median = (v: readonly number[]) => {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/**
 * Parses the picked export files. Sleep: deep + light minutes per night (wake time excluded), ending at `stop`, so the
 * night lands on the wake-up day. Resting HR: per local date, the lowest median of the 30-minute buckets between 00:00
 * and 07:00 that hold at least 3 samples. Weight: kg with its timestamp. Malformed rows are counted, never fatal.
 */
export function parseZeppExport(files: ReadonlyArray<{ name: string; text: string }>): ZeppParseResult {
  const records: HealthRecord[] = [];
  const skipped: ZeppSkip[] = [];
  const unrecognized: string[] = [];
  const seen = new Set<string>();
  const add = (file: ZeppFileKind, r: HealthRecord) => {
    if (seen.has(r.id)) return skipped.push({ file, reason: "duplicate" });
    seen.add(r.id);
    records.push(r);
  };
  const hrByDay = new Map<string, Map<number, number[]>>();

  for (const f of files) {
    const kind = classifyZeppFile(f.name);
    if (kind === "sleep") {
      const t = table(f.text, ["deepSleepTime", "shallowSleepTime", "stop"]);
      if (!t) { unrecognized.push(f.name); continue; }
      for (const row of t.rows) {
        const deep = num(row[t.col("deepSleepTime")]);
        const light = num(row[t.col("shallowSleepTime")]);
        if (deep === null && light === null) { skipped.push({ file: kind, reason: "bad_range" }); continue; }
        const minutes = (deep ?? 0) + (light ?? 0);
        if (minutes <= 0) continue; // a day without sleep data in the export (all zeros) is not a night
        const end = toIso(row[t.col("stop")]);
        if (end === null) { skipped.push({ file: kind, reason: "missing_time" }); continue; }
        const start = new Date(Date.parse(end) - minutes * 60_000).toISOString();
        add(kind, { kind: "sleep", source: SRC, id: `zepp:sleep:${end}`, start, end });
      }
    } else if (kind === "heartRate") {
      const t = table(f.text, ["date", "time", "heartRate"]);
      if (!t) { unrecognized.push(f.name); continue; }
      for (const row of t.rows) {
        const day = parseDay(row[t.col("date")] ?? "");
        const time = /^(\d{1,2}):(\d{2})/.exec((row[t.col("time")] ?? "").trim());
        const bpm = num(row[t.col("heartRate")]);
        if (day === null) { skipped.push({ file: kind, reason: "missing_date" }); continue; }
        if (!time) { skipped.push({ file: kind, reason: "missing_time" }); continue; }
        if (bpm === null || bpm <= 0) { skipped.push({ file: kind, reason: "bad_range" }); continue; }
        const minuteOfDay = Number(time[1]) * 60 + Number(time[2]);
        if (minuteOfDay < ZEPP_RESTING_HR.fromHour * 60 || minuteOfDay >= ZEPP_RESTING_HR.toHour * 60) continue;
        const buckets = hrByDay.get(day) ?? new Map<number, number[]>();
        const b = Math.floor(minuteOfDay / ZEPP_RESTING_HR.bucketMinutes);
        buckets.set(b, [...(buckets.get(b) ?? []), bpm]);
        hrByDay.set(day, buckets);
      }
    } else if (kind === "body") {
      const t = table(f.text, ["timestamp", "weight"]);
      if (!t) { unrecognized.push(f.name); continue; }
      for (const row of t.rows) {
        const at = toIso(row[t.col("timestamp")]);
        const kg = num(row[t.col("weight")]);
        if (at === null) { skipped.push({ file: kind, reason: "missing_time" }); continue; }
        if (kg === null || kg <= 0) { skipped.push({ file: kind, reason: "bad_range" }); continue; }
        add(kind, { kind: "weight", source: SRC, id: `zepp:weight:${at}`, at, value: kg, unit: "kg" });
      }
    } else {
      unrecognized.push(f.name);
    }
  }

  for (const [day, buckets] of [...hrByDay.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const medians = [...buckets.values()].filter((v) => v.length >= ZEPP_RESTING_HR.minSamples).map(median);
    if (medians.length === 0) continue;
    // noon UTC of the local date stays on the same day in Europe/Warsaw
    add("heartRate", { kind: "resting_hr", source: SRC, id: `zepp:rhr:${day}`, at: `${day}T12:00:00.000Z`, bpm: Math.round(Math.min(...medians)) });
  }
  return { records, skipped, unrecognized };
}

export interface ZeppTextPreview {
  preview: HealthImportPreview;
  /** files that are not part of the Zepp layout */
  unrecognized: string[];
}

/** Raw text of the picked Zepp files → the same preview as the Garmin and Apple Health imports (`mapHealthRecords`). */
export function previewZeppTexts(files: ReadonlyArray<{ name: string; text: string }>, existing: readonly WellnessRow[]): ZeppTextPreview {
  const parsed = parseZeppExport(files);
  return { preview: buildHealthImportPreview(parsed.records, parsed.skipped.map((s) => ({ reason: s.reason })), existing), unrecognized: parsed.unrecognized };
}
