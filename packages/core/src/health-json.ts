// Generic JSON shape for health data (Health Connect / HealthKit exports, hand-made files) → `HealthRecord[]`.
// Pure validation of untrusted input: no dependencies, no native code. Plausibility ranges and
// deduplication stay in `mapHealthRecords`; this layer only checks the shape and says why an item was dropped.

import { HEALTH_SOURCES, type HealthRecord, type HealthSource } from "./health-import";

export const HEALTH_JSON_MAX_RECORDS = 200_000;

export type HealthJsonInvalidReason =
  | "not_object"
  | "bad_kind"
  | "bad_source"
  | "bad_id"
  | "bad_field"
  | "bad_unit";

export interface HealthJsonInvalid {
  index: number;
  reason: HealthJsonInvalidReason;
}

export interface HealthJsonResult {
  records: HealthRecord[];
  invalid: HealthJsonInvalid[];
  /** Set when the whole document was refused; `records` is then empty. */
  error?: "bad_document" | "too_many_records";
}

const WEIGHT_UNITS = ["kg", "lb", "g"] as const;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);
const finite = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/**
 * Document shape: `{ "source": "health_connect", "records": [ { "kind": "steps", "id": "…", … } ] }`.
 * A bare array of records is accepted too (each item then needs its own `source`, or `defaultSource` is used).
 * Numbers must be real JSON numbers; numeric strings are rejected on purpose.
 */
export function parseHealthJson(input: unknown, defaultSource?: HealthSource): HealthJsonResult {
  let list: unknown[];
  let docSource: unknown = defaultSource;
  if (Array.isArray(input)) {
    list = input;
  } else if (isObj(input) && Array.isArray(input.records)) {
    list = input.records;
    if (input.source !== undefined) docSource = input.source;
  } else {
    return { records: [], invalid: [], error: "bad_document" };
  }
  if (list.length > HEALTH_JSON_MAX_RECORDS) return { records: [], invalid: [], error: "too_many_records" };

  const records: HealthRecord[] = [];
  const invalid: HealthJsonInvalid[] = [];

  list.forEach((item, index) => {
    const bad = (reason: HealthJsonInvalidReason) => void invalid.push({ index, reason });
    if (!isObj(item)) return bad("not_object");
    const source = str(item.source ?? docSource);
    if (source === null || !(HEALTH_SOURCES as readonly string[]).includes(source)) return bad("bad_source");
    const id = str(item.id);
    if (id === null) return bad("bad_id");
    const base = { source, id };

    switch (item.kind) {
      case "workout": {
        const sport = str(item.sport), start = str(item.start), end = str(item.end);
        if (sport === null || start === null || end === null) return bad("bad_field");
        const rec: HealthRecord = { kind: "workout", ...base, sport, start, end };
        if (item.distanceM !== undefined) {
          const d = finite(item.distanceM);
          if (d === null) return bad("bad_field");
          rec.distanceM = d;
        }
        if (item.avgHr !== undefined) {
          const h = finite(item.avgHr);
          if (h === null) return bad("bad_field");
          rec.avgHr = h;
        }
        return void records.push(rec);
      }
      case "steps": {
        const start = str(item.start), end = str(item.end), count = finite(item.count);
        if (start === null || end === null || count === null) return bad("bad_field");
        return void records.push({ kind: "steps", ...base, start, end, count });
      }
      case "sleep": {
        const start = str(item.start), end = str(item.end);
        if (start === null || end === null) return bad("bad_field");
        return void records.push({ kind: "sleep", ...base, start, end });
      }
      case "resting_hr": {
        const at = str(item.at), bpm = finite(item.bpm);
        if (at === null || bpm === null) return bad("bad_field");
        return void records.push({ kind: "resting_hr", ...base, at, bpm });
      }
      case "hrv": {
        const at = str(item.at), ms = finite(item.ms);
        if (at === null || ms === null) return bad("bad_field");
        return void records.push({ kind: "hrv", ...base, at, ms });
      }
      case "weight": {
        const at = str(item.at), value = finite(item.value);
        if (at === null || value === null) return bad("bad_field");
        const unit = (WEIGHT_UNITS as readonly unknown[]).includes(item.unit) ? (item.unit as "kg" | "lb" | "g") : null;
        if (unit === null) return bad("bad_unit");
        return void records.push({ kind: "weight", ...base, at, value, unit });
      }
      default:
        return bad("bad_kind");
    }
  });

  return { records, invalid };
}
