// Oura daily sleep export (CSV from the Oura account page) → neutral `HealthRecord[]` (issue #2392).
// Pure: gets the CSV text, no Oura API, no network. Oura's own sleep/readiness scores are ignored on purpose
// (readiness is computed by us). Column names are matched loosely, so both `total_sleep_duration` (seconds)
// and `Total Sleep Duration` variants work. Only the main sleep of a day counts; naps are skipped.
// The night belongs to the `day` column (the wake-up day Oura uses).

import { norm, detectDelimiter, parseNumber, splitRows, parseDay } from "./csv-util";
import { HEALTH_LIMITS, type HealthRecord } from "./health-import";

const SRC = "oura_export";

export const OURA_LIMITS = { maxBytes: 10_000_000, maxRows: 100_000 } as const;

export type OuraRowError = "bad_date" | "bad_number" | "out_of_range";

export interface OuraResult {
  records: HealthRecord[];
  rowErrors: Array<{ line: number; field: "sleep" | "resting_hr" | "hrv" | "date"; reason: OuraRowError }>;
  naps: number;
  /** Days seen more than once (the longest sleep is kept). */
  duplicateDays: number;
  problem: "no_day_column" | "no_known_metric" | "too_large" | null;
}

const empty = (problem: OuraResult["problem"]): OuraResult => ({ records: [], rowErrors: [], naps: 0, duplicateDays: 0, problem });

const morningOf = (day: string) => `${day}T07:00:00.000Z`;
const noonOf = (day: string) => `${day}T12:00:00.000Z`;

export function parseOuraSleepCsv(text: string): OuraResult {
  if (text.length > OURA_LIMITS.maxBytes) return empty("too_large");
  const clean = text.replace(/^﻿/, "");
  const rows = splitRows(clean, detectDelimiter(clean.split(/\r?\n/, 1)[0] ?? ""));
  const header = (rows[0] ?? []).map(norm);
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const iDay = col("day", "date", "bedtime end date");
  const iType = col("type", "sleep type");
  const iSleepS = col("total sleep duration", "total sleep duration s");
  const iRhr = col("lowest resting heart rate", "lowest heart rate", "resting heart rate", "average resting heart rate");
  const iHrv = col("average hrv", "hrv", "avg hrv");
  if (iDay < 0) return empty("no_day_column");
  if (iSleepS < 0 && iRhr < 0 && iHrv < 0) return empty("no_known_metric");

  const result = empty(null);
  const days = new Map<string, { sleepMin: number | null; bpm: number | null; ms: number | null; asleepS: number }>();
  const cell = (r: string[], i: number) => (i >= 0 ? (r[i] ?? "") : "");

  for (let n = 1; n < rows.length && n <= OURA_LIMITS.maxRows; n++) {
    const r = rows[n] ?? [];
    if (r.every((c) => c.trim() === "")) continue;
    const line = n + 1;
    const day = parseDay(cell(r, iDay));
    if (!day) { result.rowErrors.push({ line, field: "date", reason: "bad_date" }); continue; }
    const type = norm(cell(r, iType));
    if (iType >= 0 && type !== "" && type !== "long sleep" && type !== "sleep") { result.naps += 1; continue; }

    const num = (i: number, field: "sleep" | "resting_hr" | "hrv"): number | null => {
      const v = parseNumber(cell(r, i));
      if (v === null) return null;
      if (Number.isNaN(v)) { result.rowErrors.push({ line, field, reason: "bad_number" }); return null; }
      return v;
    };
    const sleepS = num(iSleepS, "sleep");
    const rhr = num(iRhr, "resting_hr");
    const hrv = num(iHrv, "hrv");

    let sleepMin: number | null = null;
    if (sleepS !== null && sleepS > 0) {
      const m = Math.round(sleepS / 60);
      if (m < HEALTH_LIMITS.sleepMinutesPerSession.min || m > HEALTH_LIMITS.sleepMinutesPerSession.max) result.rowErrors.push({ line, field: "sleep", reason: "out_of_range" });
      else sleepMin = m;
    }
    let bpm: number | null = null;
    if (rhr !== null && rhr > 0) {
      const b = Math.round(rhr);
      if (b < HEALTH_LIMITS.restingHr.min || b > HEALTH_LIMITS.restingHr.max) result.rowErrors.push({ line, field: "resting_hr", reason: "out_of_range" });
      else bpm = b;
    }
    let ms: number | null = null;
    if (hrv !== null && hrv > 0) {
      if (hrv < HEALTH_LIMITS.hrvMs.min || hrv > HEALTH_LIMITS.hrvMs.max) result.rowErrors.push({ line, field: "hrv", reason: "out_of_range" });
      else ms = Math.round(hrv * 10) / 10;
    }
    if (sleepMin === null && bpm === null && ms === null) continue;

    const prev = days.get(day);
    const asleepS = sleepMin ?? 0;
    if (!prev) days.set(day, { sleepMin, bpm, ms, asleepS });
    else {
      result.duplicateDays += 1;
      if (asleepS > prev.asleepS) days.set(day, { sleepMin, bpm, ms, asleepS });
    }
  }

  for (const [day, d] of [...days].sort(([a], [b]) => a.localeCompare(b))) {
    if (d.sleepMin !== null) {
      const end = morningOf(day);
      result.records.push({ kind: "sleep", source: SRC, id: `sleep:${day}`, start: new Date(Date.parse(end) - d.sleepMin * 60_000).toISOString(), end });
    }
    if (d.bpm !== null) result.records.push({ kind: "resting_hr", source: SRC, id: `resting_hr:${day}`, at: noonOf(day), bpm: d.bpm });
    if (d.ms !== null) result.records.push({ kind: "hrv", source: SRC, id: `hrv:${day}`, at: noonOf(day), ms: d.ms });
  }
  return result;
}
