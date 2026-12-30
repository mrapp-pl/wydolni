// Withings `weight.csv` (account data export) → neutral `HealthRecord[]` for the existing import preview (issue #2393).
// Pure: gets the CSV text, no Withings API, no network. Columns (names vary a little between exports):
//   Date, Weight (kg) | Weight (lb), Fat mass (kg)|Fat mass (lb), Body fat (%) …, Comments
// Timestamps in the export carry no zone and are UTC, so the day is the Europe/Warsaw day of that instant.
// Several weigh-ins in one day collapse to the first one of that day (the morning value). Body fat is only reported
// (percent per day), because there is no storage for it.

import { warsawLocalDate } from "./activity-model";
import { detectDelimiter, norm, parseNumber, splitRows } from "./csv-util";
import { HEALTH_LIMITS, type HealthRecord } from "./health-import";

const SRC = "withings_export";
const LB_TO_KG = 0.45359237;

export const WITHINGS_LIMITS = { maxBytes: 5_000_000, maxRows: 100_000 } as const;

export type WithingsRowError = "bad_date" | "bad_weight" | "out_of_range";

export interface WithingsResult {
  records: HealthRecord[];
  /** Body fat % per day (of the weigh-in that was kept); display only. */
  bodyFatPct: Record<string, number>;
  /** 1-based file line numbers of rejected rows. */
  rowErrors: Array<{ line: number; reason: WithingsRowError }>;
  /** Weigh-ins dropped because an earlier one on the same day was kept. */
  extraWeighIns: number;
  /** The text is not a Withings weight file, or is over the size limit. */
  problem: "no_weight_column" | "too_large" | null;
}

const empty = (problem: WithingsResult["problem"]): WithingsResult => ({ records: [], bodyFatPct: {}, rowErrors: [], extraWeighIns: 0, problem });

const noonOf = (day: string) => `${day}T12:00:00.000Z`;

/** `2026-12-01 07:32:10` (UTC, no zone) or ISO with zone → ISO instant; otherwise null. */
function instantOf(raw: string): string | null {
  const t = raw.trim().replace(" ", "T");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(t)) return null;
  const withZone = /(Z|[+-]\d{2}(:?\d{2})?)$/.test(t) ? t : `${t}Z`;
  const ms = Date.parse(withZone);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

export function parseWithingsWeightCsv(text: string): WithingsResult {
  if (text.length > WITHINGS_LIMITS.maxBytes) return empty("too_large");
  const clean = text.replace(/^﻿/, "");
  const delimiter = detectDelimiter(clean.split(/\r?\n/, 1)[0] ?? "");
  const rows = splitRows(clean, delimiter);
  const header = (rows[0] ?? []).map(norm);
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const iDate = col("date", "date time", "datetime");
  const iKg = col("weight kg", "weight (kg)");
  const iLb = col("weight lb", "weight lbs", "weight (lb)");
  const iFatPct = col("body fat", "body fat percent", "fat percent", "fat ratio");
  const iFatMass = col("fat mass kg", "fat mass");
  if (iDate < 0 || (iKg < 0 && iLb < 0)) return empty("no_weight_column");

  const result = empty(null);
  const firstOfDay = new Map<string, { at: string; kg: number; line: number; fatPct: number | null }>();
  const cell = (r: string[], i: number) => (i >= 0 ? (r[i] ?? "") : "");

  for (let n = 1; n < rows.length && n <= WITHINGS_LIMITS.maxRows; n++) {
    const r = rows[n] ?? [];
    if (r.every((c) => c.trim() === "")) continue;
    const line = n + 1;
    const at = instantOf(cell(r, iDate));
    if (!at) { result.rowErrors.push({ line, reason: "bad_date" }); continue; }
    const kgRaw = parseNumber(cell(r, iKg));
    const lbRaw = iKg < 0 || kgRaw === null ? parseNumber(cell(r, iLb)) : null;
    const value = kgRaw !== null ? kgRaw : lbRaw;
    if (value === null) continue; // a row with only body composition is not an error
    if (Number.isNaN(value)) { result.rowErrors.push({ line, reason: "bad_weight" }); continue; }
    const kg = kgRaw !== null ? value : value * LB_TO_KG;
    if (kg < HEALTH_LIMITS.weightKg.min || kg > HEALTH_LIMITS.weightKg.max) { result.rowErrors.push({ line, reason: "out_of_range" }); continue; }

    let fatPct: number | null = null;
    const pct = parseNumber(cell(r, iFatPct));
    if (pct !== null && !Number.isNaN(pct) && pct > 0 && pct < 80) fatPct = Math.round(pct * 10) / 10;
    else if (iFatPct < 0) {
      const mass = parseNumber(cell(r, iFatMass));
      if (mass !== null && !Number.isNaN(mass) && mass > 0 && mass < kg) {
        const fatKg = kgRaw !== null ? mass : mass * LB_TO_KG;
        const p = (fatKg / kg) * 100;
        if (p < 80) fatPct = Math.round(p * 10) / 10;
      }
    }

    const day = warsawLocalDate(at);
    const kept = firstOfDay.get(day);
    if (!kept) firstOfDay.set(day, { at, kg, line, fatPct });
    else {
      result.extraWeighIns += 1;
      if (at < kept.at) firstOfDay.set(day, { at, kg, line, fatPct });
    }
  }

  for (const [day, w] of [...firstOfDay].sort(([a], [b]) => a.localeCompare(b))) {
    result.records.push({ kind: "weight", source: SRC, id: `weight:${day}`, at: noonOf(day), value: Math.round(w.kg * 100) / 100, unit: "kg" });
    if (w.fatPct !== null) result.bodyFatPct[day] = w.fatPct;
  }
  return result;
}
