// Samsung Health "Download personal data" CSV files (issue #2151): one file per data type, a metadata first line
// (`com.samsung.health.weight,6302002,2`) and long dotted column names (`com.samsung.health.weight.weight`).
// Pure mapping into the neutral HealthRecord shape used by the body-data import (wellness-csv.ts).
// Times in the file are UTC with a separate `time_offset` column; the day is taken in Europe/Warsaw.
// Sleep: one night per wake-up day — the longest session counts, naps are skipped.

import { warsawLocalDate } from "./activity-model";
import { parseNumber, splitRows } from "./csv-util";
import { HEALTH_LIMITS, type HealthRecord } from "./health-import";

const SOURCE = "csv_import";

export type SamsungKind = "weight" | "sleep" | "heart_rate" | "unknown";

export interface SamsungCsvResult {
  kind: SamsungKind;
  records: HealthRecord[];
  /** row numbers (file line, metadata line = 1) that could not be read */
  badLines: number[];
  /** naps (shorter sessions on a day that has a longer one) */
  naps: number;
  ignoredColumns: string[];
}

/** True when the file starts with Samsung Health's metadata line. */
export function isSamsungHealthCsv(text: string): boolean {
  return /^﻿?com\.samsung\.(s?health)\.[a-z_.]+,/i.test(text.trimStart());
}

function kindOf(meta: string): SamsungKind {
  const m = meta.toLowerCase();
  if (/\.weight\b/.test(m)) return "weight";
  if (/\.sleep\b/.test(m) && !/sleep_stage|sleep_combined|sleep_goal/.test(m)) return "sleep";
  if (/heart_rate/.test(m)) return "heart_rate";
  return "unknown";
}

/** `com.samsung.health.weight.weight` → `weight`; plain names stay. */
const shortName = (h: string) => h.trim().split(".").pop()!.toLowerCase();

/** `2026-12-01 22:10:00.000` (UTC) → epoch ms. */
function utcMs(raw: string): number | null {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)/.exec(raw.trim());
  if (!m) return null;
  const ms = Date.parse(`${m[1]}T${m[2]}Z`);
  return Number.isFinite(ms) ? ms : null;
}

const dayOf = (ms: number) => warsawLocalDate(new Date(ms).toISOString());

export function mapSamsungHealthCsv(text: string): SamsungCsvResult {
  const rows = splitRows(text.replace(/^﻿/, "").trimStart(), ",");
  const meta = rows[0]?.[0] ?? "";
  const kind = kindOf(meta);
  const header = (rows[1] ?? []).map(shortName);
  const raw = (rows[1] ?? []).map((h) => h.trim());
  const col = (name: string) => header.indexOf(name);
  const result: SamsungCsvResult = { kind, records: [], badLines: [], naps: 0, ignoredColumns: [] };
  const used = new Set<number>();
  const take = (name: string) => {
    const i = col(name);
    if (i >= 0) used.add(i);
    return i;
  };

  if (kind === "weight") {
    const wi = take("weight");
    const si = take("start_time");
    const latest = new Map<string, { ms: number; kg: number; line: number }>();
    for (let n = 2; n < rows.length; n++) {
      const r = rows[n]!;
      if (r.every((c) => c.trim() === "")) continue;
      const ms = utcMs(r[si] ?? "");
      const kg = parseNumber((r[wi] ?? "").trim());
      if (ms === null || kg === null || !Number.isFinite(kg)) { result.badLines.push(n + 1); continue; }
      if (kg < HEALTH_LIMITS.weightKg.min || kg > HEALTH_LIMITS.weightKg.max) { result.badLines.push(n + 1); continue; }
      const day = dayOf(ms);
      const prev = latest.get(day);
      if (!prev || ms >= prev.ms) latest.set(day, { ms, kg, line: n + 1 });
    }
    for (const [day, w] of latest) result.records.push({ kind: "weight", source: SOURCE, id: `samsung:weight:${day}`, at: `${day}T12:00:00.000Z`, value: w.kg, unit: "kg" });
  } else if (kind === "sleep") {
    const si = take("start_time");
    const ei = take("end_time");
    const nights = new Map<string, { s: number; e: number }[]>();
    for (let n = 2; n < rows.length; n++) {
      const r = rows[n]!;
      if (r.every((c) => c.trim() === "")) continue;
      const s = utcMs(r[si] ?? "");
      const e = utcMs(r[ei] ?? "");
      if (s === null || e === null || e <= s) { result.badLines.push(n + 1); continue; }
      const minutes = (e - s) / 60_000;
      if (minutes < HEALTH_LIMITS.sleepMinutesPerSession.min || minutes > HEALTH_LIMITS.sleepMinutesPerSession.max) { result.badLines.push(n + 1); continue; }
      const day = dayOf(e);
      nights.set(day, [...(nights.get(day) ?? []), { s, e }]);
    }
    for (const [day, list] of nights) {
      const sorted = [...list].sort((a, b) => b.e - b.s - (a.e - a.s));
      const main = sorted[0]!;
      result.naps += sorted.length - 1;
      result.records.push({ kind: "sleep", source: SOURCE, id: `samsung:sleep:${day}`, start: new Date(main.s).toISOString(), end: new Date(main.e).toISOString() });
    }
  }
  // times are UTC; `time_offset` only says which zone the phone was in, the Warsaw day is computed from UTC
  const off = col("time_offset");
  if (off >= 0 && kind !== "unknown") used.add(off);
  result.ignoredColumns = raw.filter((h, i) => h !== "" && !used.has(i));
  return result;
}
