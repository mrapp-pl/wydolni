// Google Fit data from Google Takeout ("Fit / Daily activity metrics" CSV files) → neutral `HealthRecord[]` for the
// existing body-data import preview (issue #2394). Pure: gets the text of CSV files, no network, no ZIP reading here.
// Two file shapes exist in Takeout and both are read:
//   - the daily summary:   `Date,Step count,Average weight (kg),Min heart rate (bpm),…`  (one row per day)
//   - the per-day files:   `Start time,End time,Step count,…`                             (rows per time segment)
// Weight is the day's average; Google Fit has no resting heart rate, so the day's lowest heart rate stands in for it
// (counted in `minHrDays` so the preview can say so). Days are Europe/Warsaw days; decimal commas are read.
// When a day is in a summary file and in segment files, the summary wins (steps are never added twice).

import { warsawLocalDate } from "./activity-model";
import { detectDelimiter, norm, parseDay, parseNumber, splitRows } from "./csv-util";
import { HEALTH_LIMITS, type HealthRecord } from "./health-import";

const SRC = "csv_import";
const MAX_ROWS = 200_000;
const MAX_FILE_CHARS = 20_000_000;

export interface GoogleFitSkip {
  /** 1-based line in the file (header = 1) */
  line: number;
  reason: "bad_date" | "out_of_range" | "unreadable_number";
  field: "steps" | "weight_kg" | "resting_hr" | "date";
}

export interface GoogleFitFileResult {
  /** `summary` = a row per day, `segments` = rows per time slice of a day, `unknown` = not a Fit metrics file */
  shape: "summary" | "segments" | "unknown";
  days: Map<string, GoogleFitDay>;
  skipped: GoogleFitSkip[];
  /** rows past the size limit that were not read */
  truncatedRows: number;
}

export interface GoogleFitDay {
  steps?: number;
  weightKg?: number;
  minHr?: number;
}

export interface GoogleFitTakeoutResult {
  records: HealthRecord[];
  skipped: GoogleFitSkip[];
  unrecognized: string[];
  truncatedRows: number;
  /** days whose heart rate is the day's lowest reading, not a measured resting rate */
  minHrDays: number;
}

const noonOf = (day: string) => `${day}T12:00:00.000Z`;

/** `2026-12-01.csv` or a path ending with it → `2026-12-01`; anything else → null. */
export function googleFitFileDay(name: string): string | null {
  const base = (name.split(/[\\/]/).pop() ?? name).toLowerCase();
  const m = /^(\d{4}-\d{2}-\d{2})\.csv$/.exec(base);
  return m ? m[1]! : null;
}

/** True for a CSV that looks like a Fit metrics file (a date or start-time column plus a known metric). */
export function isGoogleFitCsv(text: string): boolean {
  const first = text.replace(/^﻿/, "").split(/\r?\n/, 1)[0] ?? "";
  const cols = splitRows(first, detectDelimiter(first))[0]?.map(norm) ?? [];
  return (cols.includes("date") || cols.includes("start time")) && cols.some((c) => c === "step count" || c.startsWith("average weight") || c.startsWith("min heart rate"));
}

/** Reads one CSV. `fileName` supplies the day for per-day files that have no date column. */
export function mapGoogleFitDailyCsv(text: string, fileName?: string): GoogleFitFileResult {
  const result: GoogleFitFileResult = { shape: "unknown", days: new Map(), skipped: [], truncatedRows: 0 };
  if (text.length > MAX_FILE_CHARS) return { ...result, truncatedRows: -1 };
  const clean = text.replace(/^﻿/, "").trimStart();
  const rows = splitRows(clean, detectDelimiter(clean.split(/\r?\n/, 1)[0] ?? ""));
  const header = (rows[0] ?? []).map(norm);
  const idx = (pred: (h: string) => boolean) => header.findIndex(pred);
  const dateI = idx((h) => h === "date");
  const startI = idx((h) => h === "start time");
  const stepsI = idx((h) => h === "step count");
  const weightI = idx((h) => h.startsWith("average weight"));
  const hrI = idx((h) => h.startsWith("min heart rate"));
  if ((dateI < 0 && startI < 0) || (stepsI < 0 && weightI < 0 && hrI < 0)) return result;
  result.shape = dateI >= 0 ? "summary" : "segments";
  const fileDay = fileName ? googleFitFileDay(fileName) : null;

  const weights = new Map<string, number[]>();
  const mins = new Map<string, number>();
  const body = rows.slice(1, MAX_ROWS + 1);
  result.truncatedRows = Math.max(0, rows.length - 1 - MAX_ROWS);
  body.forEach((r, i) => {
    const line = i + 2;
    if (r.every((c) => c.trim() === "")) return;
    const day = dateI >= 0 ? parseDay(r[dateI] ?? "") : (parseDay(r[startI] ?? "") ?? fileDay);
    if (!day) { result.skipped.push({ line, reason: "bad_date", field: "date" }); return; }
    const entry = result.days.get(day) ?? {};
    const num = (col: number, field: GoogleFitSkip["field"]): number | null => {
      if (col < 0) return null;
      const v = parseNumber(r[col] ?? "");
      if (v === null) return null;
      if (!Number.isFinite(v)) { result.skipped.push({ line, reason: "unreadable_number", field }); return null; }
      return v;
    };
    const steps = num(stepsI, "steps");
    if (steps !== null) {
      if (steps < HEALTH_LIMITS.stepsPerRecord.min || steps > HEALTH_LIMITS.stepsPerRecord.max) result.skipped.push({ line, reason: "out_of_range", field: "steps" });
      else if (steps > 0) entry.steps = (entry.steps ?? 0) + Math.round(steps);
    }
    const kg = num(weightI, "weight_kg");
    if (kg !== null && kg !== 0) {
      if (kg < HEALTH_LIMITS.weightKg.min || kg > HEALTH_LIMITS.weightKg.max) result.skipped.push({ line, reason: "out_of_range", field: "weight_kg" });
      else weights.set(day, [...(weights.get(day) ?? []), kg]);
    }
    const hr = num(hrI, "resting_hr");
    if (hr !== null && hr !== 0) {
      const bpm = Math.round(hr);
      if (bpm < HEALTH_LIMITS.restingHr.min || bpm > HEALTH_LIMITS.restingHr.max) result.skipped.push({ line, reason: "out_of_range", field: "resting_hr" });
      else mins.set(day, Math.min(mins.get(day) ?? Infinity, bpm));
    }
    result.days.set(day, entry);
  });
  for (const [day, list] of weights) result.days.get(day)!.weightKg = Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10;
  for (const [day, bpm] of mins) result.days.get(day)!.minHr = bpm;
  return result;
}

/**
 * All CSV files of a Takeout archive (already unzipped) → records. Files that are not Fit metrics are named in
 * `unrecognized`. A day found in a summary file replaces the same day from segment files.
 */
export function mapGoogleFitTakeout(files: ReadonlyArray<{ name: string; text: string }>): GoogleFitTakeoutResult {
  const out: GoogleFitTakeoutResult = { records: [], skipped: [], unrecognized: [], truncatedRows: 0, minHrDays: 0 };
  const summary = new Map<string, GoogleFitDay>();
  const segments = new Map<string, GoogleFitDay>();
  for (const f of files) {
    const r = mapGoogleFitDailyCsv(f.text, f.name);
    if (r.shape === "unknown") { out.unrecognized.push(f.name); continue; }
    out.skipped.push(...r.skipped);
    out.truncatedRows += r.truncatedRows;
    const target = r.shape === "summary" ? summary : segments;
    for (const [day, d] of r.days) {
      const prev = target.get(day);
      if (!prev) { target.set(day, { ...d }); continue; }
      // same day twice in one kind: segments add up (several files for one day), a repeated summary row is overwritten
      if (r.shape === "segments" && d.steps !== undefined) prev.steps = (prev.steps ?? 0) + d.steps;
      else if (d.steps !== undefined) prev.steps = d.steps;
      if (d.weightKg !== undefined) prev.weightKg = d.weightKg;
      if (d.minHr !== undefined) prev.minHr = prev.minHr === undefined ? d.minHr : Math.min(prev.minHr, d.minHr);
    }
  }
  const days = new Map<string, GoogleFitDay>(segments);
  for (const [day, d] of summary) days.set(day, { ...segments.get(day), ...d });
  for (const day of [...days.keys()].sort()) {
    const d = days.get(day)!;
    if (d.steps !== undefined) {
      out.records.push({ kind: "steps", source: SRC, id: `googlefit:steps:${day}`, start: `${day}T11:00:00.000Z`, end: `${day}T12:00:00.000Z`, count: d.steps });
    }
    if (d.weightKg !== undefined) out.records.push({ kind: "weight", source: SRC, id: `googlefit:weight:${day}`, at: noonOf(day), value: d.weightKg, unit: "kg" });
    if (d.minHr !== undefined) {
      out.records.push({ kind: "resting_hr", source: SRC, id: `googlefit:resting_hr:${day}`, at: noonOf(day), bpm: d.minHr });
      out.minHrDays++;
    }
  }
  return out;
}

/** The Warsaw day of an instant — exported so callers can group segment files the same way. */
export const googleFitDayOf = (iso: string) => warsawLocalDate(iso);
