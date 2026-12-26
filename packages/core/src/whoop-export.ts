// Whoop data export (`physiological_cycles.csv`) → neutral `HealthRecord[]` (issue #2345).
// Pure: gets the CSV text, no Whoop API, no network. Whoop's own recovery, strain and sleep scores are ignored on
// purpose (readiness is computed by us); skin temperature and respiratory rate are not read at all.
// Whoop writes local clock times plus a `Cycle timezone` column (`UTC+01:00`); the night belongs to the day of the
// wake-up (Europe/Warsaw day of `Wake onset`, else of `Cycle start time`). Naps are skipped.

import { norm, detectDelimiter, parseNumber, splitRows, parseDay } from "./csv-util";
import { HEALTH_LIMITS, type HealthRecord } from "./health-import";

const SRC = "whoop_export";

export const WHOOP_LIMITS = { maxBytes: 10_000_000, maxRows: 100_000 } as const;

export type WhoopRowError = "bad_date" | "bad_number" | "out_of_range";

export interface WhoopResult {
  records: HealthRecord[];
  rowErrors: Array<{ line: number; field: "sleep" | "resting_hr" | "hrv" | "date"; reason: WhoopRowError }>;
  naps: number;
  /** Days seen more than once (the longest sleep is kept). */
  duplicateDays: number;
  problem: "no_day_column" | "no_known_metric" | "too_large" | null;
}

const empty = (problem: WhoopResult["problem"]): WhoopResult => ({ records: [], rowErrors: [], naps: 0, duplicateDays: 0, problem });

const morningOf = (day: string) => `${day}T07:00:00.000Z`;
const noonOf = (day: string) => `${day}T12:00:00.000Z`;

/** `2026-12-02 06:30:00` + `UTC+01:00` → the Warsaw day of that moment; a value without a zone is taken as written. */
function whoopDay(time: string, zone: string): string | null {
  const t = time.trim();
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?/.exec(t);
  const z = /^(?:UTC|GMT)?\s*([+-])(\d{1,2})(?::?(\d{2}))?$/i.exec(zone.trim());
  if (m && z) {
    const sign = z[1];
    const hh = (z[2] ?? "0").padStart(2, "0");
    const mm = z[3] ?? "00";
    return parseDay(`${m[1]}T${m[2]}:${m[3] ?? "00"}${sign}${hh}:${mm}`);
  }
  return parseDay(t);
}

export function parseWhoopCyclesCsv(text: string): WhoopResult {
  if (text.length > WHOOP_LIMITS.maxBytes) return empty("too_large");
  const clean = text.replace(/^﻿/, "");
  const rows = splitRows(clean, detectDelimiter(clean.split(/\r?\n/, 1)[0] ?? ""));
  const header = (rows[0] ?? []).map(norm);
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const iWake = col("wake onset");
  const iStart = col("cycle start time", "cycle start");
  const iZone = col("cycle timezone", "timezone");
  const iNap = col("nap");
  const iAsleep = col("asleep duration min", "asleep duration");
  const iRhr = col("resting heart rate bpm", "resting heart rate");
  const iHrv = col("heart rate variability ms", "heart rate variability", "hrv ms");
  if (iWake < 0 && iStart < 0) return empty("no_day_column");
  if (iAsleep < 0 && iRhr < 0 && iHrv < 0) return empty("no_known_metric");

  const result = empty(null);
  const days = new Map<string, { sleepMin: number | null; bpm: number | null; ms: number | null; asleep: number }>();
  const cell = (r: string[], i: number) => (i >= 0 ? (r[i] ?? "") : "");

  for (let n = 1; n < rows.length && n <= WHOOP_LIMITS.maxRows; n++) {
    const r = rows[n] ?? [];
    if (r.every((c) => c.trim() === "")) continue;
    const line = n + 1;
    const zone = cell(r, iZone);
    const day = (iWake >= 0 && cell(r, iWake).trim() !== "" ? whoopDay(cell(r, iWake), zone) : null) ?? whoopDay(cell(r, iStart), zone);
    if (!day) { result.rowErrors.push({ line, field: "date", reason: "bad_date" }); continue; }
    if (["true", "yes", "1"].includes(norm(cell(r, iNap)))) { result.naps += 1; continue; }

    const num = (i: number, field: "sleep" | "resting_hr" | "hrv"): number | null => {
      const v = parseNumber(cell(r, i));
      if (v === null) return null;
      if (Number.isNaN(v)) { result.rowErrors.push({ line, field, reason: "bad_number" }); return null; }
      return v;
    };
    const asleep = num(iAsleep, "sleep");
    const rhr = num(iRhr, "resting_hr");
    const hrv = num(iHrv, "hrv");

    let sleepMin: number | null = null;
    if (asleep !== null && asleep > 0) {
      const m = Math.round(asleep);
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
    const entry = { sleepMin, bpm, ms, asleep: sleepMin ?? 0 };
    if (!prev) days.set(day, entry);
    else {
      result.duplicateDays += 1;
      if (entry.asleep > prev.asleep) days.set(day, entry);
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
