// Parser pliku `export.xml` z aplikacji Zdrowie (Apple Health) → neutralne `HealthRecord[]` dla `mapHealthRecords`.
// Czysta logika: bez DOM, bez zależności, bez sieci. Działa na kawałkach tekstu (`push`), więc duży plik
// można podawać po części. Nie buduje drzewa XML — skanuje tylko znaczniki Record / Workout / WorkoutStatistics.
// Założenie: `<` i `>` w wartościach atrybutów są zapisane jako encje (tak robi eksport Apple).
// Dane ze Stravy (sourceName) są pomijane; sama aplikacja nie wysyła nic poza urządzenie.

import { warsawLocalDate } from "./activity-model";
import { type HealthRecord } from "./health-import";

const SRC = "apple_health";
const MI_TO_M = 1609.344;
const SLEEP_MERGE_GAP_MS = 30 * 60_000;

export interface AppleHealthLimits {
  /** Maksymalna długość jednego znacznika (bajty tekstu); dłuższy = odrzucenie pliku. */
  maxTagChars: number;
  /** Maksymalna liczba przeczytanych elementów Record/Workout. */
  maxElements: number;
  /** Maksymalna liczba wpisów na liście pominiętych (reszta tylko liczona). */
  maxSkipped: number;
}

export const APPLE_HEALTH_LIMITS: AppleHealthLimits = {
  maxTagChars: 16_384,
  maxElements: 5_000_000,
  maxSkipped: 1_000,
};

export type AppleHealthSkipReason =
  | "strava_not_allowed"
  | "bad_time"
  | "bad_value"
  | "bad_unit"
  | "duplicate";

export interface AppleHealthSkip {
  /** Skrócony identyfikator typu (np. "StepCount", "Workout"). */
  type: string;
  reason: AppleHealthSkipReason;
}

export type AppleHealthError = "oversized_tag" | "unsafe_dtd" | "too_many_elements" | "bad_nesting";

export interface AppleHealthParseResult {
  records: HealthRecord[];
  skipped: AppleHealthSkip[];
  /** Ile pominięć nie zmieściło się na liście `skipped`. */
  skippedOverflow: number;
  /** Liczba elementów Record niewspieranych typów (np. energia, dystans), wg typu. */
  ignored: Record<string, number>;
  /** Gdy ustawione, plik został odrzucony w całości i `records` jest puste. */
  error?: AppleHealthError;
}

export interface AppleHealthParser {
  push(chunk: string): void;
  finish(): AppleHealthParseResult;
}

const TAG_RE = /<(\/?)(Record|Workout|WorkoutStatistics)\b([^<>]*)>/g;
const ATTR_RE = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const MAX_ATTRS = 64;
const MAX_IGNORED_KEYS = 200;

const decode = (s: string): string =>
  s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_m, e: string) => {
    switch (e) {
      case "amp": return "&";
      case "lt": return "<";
      case "gt": return ">";
      case "quot": return '"';
      case "apos": return "'";
      default: {
        const cp = e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
      }
    }
  });

function parseAttrs(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  let n = 0;
  ATTR_RE.lastIndex = 0;
  for (let m = ATTR_RE.exec(raw); m !== null && n < MAX_ATTRS; m = ATTR_RE.exec(raw), n++) {
    if (m[1] !== undefined) out[m[1]] = decode(m[2] ?? m[3] ?? "");
  }
  return out;
}

/** "2026-12-01 07:00:00 +0100" → ISO UTC; zły format → null. */
export function appleDateToIso(raw: string | undefined): string | null {
  if (!raw) return null;
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})\s*(?:([+-])(\d{2}):?(\d{2})|Z)?$/.exec(raw.trim());
  if (!m) return null;
  const zone = m[3] ? `${m[3]}${m[4]}:${m[5]}` : "Z";
  const ms = Date.parse(`${m[1]}T${m[2]}${zone}`);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

const shortType = (t: string): string =>
  t.replace(/^HK(?:Quantity|Category)TypeIdentifier/, "").replace(/^HKWorkoutActivityType/, "") || "?";

const num = (s: string | undefined): number | null => {
  if (s === undefined || s.trim() === "") return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
};

/** "FunctionalStrengthTraining" → "functional_strength_training" (potem `mapHealthSport`). */
const activityName = (t: string): string =>
  shortType(t).replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

interface PendingWorkout {
  attrs: Record<string, string>;
  avgHr: number | null;
  statDistanceM: number | null;
}

export function createAppleHealthParser(limits: AppleHealthLimits = APPLE_HEALTH_LIMITS): AppleHealthParser {
  const records: HealthRecord[] = [];
  const skipped: AppleHealthSkip[] = [];
  let skippedOverflow = 0;
  const ignored: Record<string, number> = {};
  const seen = new Set<string>();
  const stepsByDay = new Map<string, Map<string, { count: number; start: string; end: string }>>();
  const sleepIntervals: Array<[number, number]> = [];
  let carry = "";
  let elements = 0;
  let pending: PendingWorkout | null = null;
  let error: AppleHealthError | undefined;

  const skip = (type: string, reason: AppleHealthSkipReason) => {
    if (skipped.length < limits.maxSkipped) skipped.push({ type, reason });
    else skippedOverflow++;
  };
  const ignore = (type: string) => {
    const k = type in ignored || Object.keys(ignored).length < MAX_IGNORED_KEYS ? type : "(other)";
    ignored[k] = (ignored[k] ?? 0) + 1;
  };
  /** Deduplikacja po deterministycznym id; true = nowy rekord. */
  const first = (id: string, type: string): boolean => {
    if (seen.has(id)) { skip(type, "duplicate"); return false; }
    seen.add(id);
    return true;
  };

  const flushWorkout = () => {
    if (!pending) return;
    const { attrs, avgHr, statDistanceM } = pending;
    pending = null;
    const type = "Workout";
    if (/strava/i.test(attrs.sourceName ?? "")) { skip(type, "strava_not_allowed"); return; }
    const start = appleDateToIso(attrs.startDate);
    const end = appleDateToIso(attrs.endDate);
    if (!start || !end) { skip(type, "bad_time"); return; }
    const sport = activityName(attrs.workoutActivityType ?? "");
    let distanceM: number | undefined;
    const td = num(attrs.totalDistance);
    if (td !== null) {
      const u = (attrs.totalDistanceUnit ?? "km").toLowerCase();
      const f = u === "km" ? 1000 : u === "m" ? 1 : u === "mi" ? MI_TO_M : null;
      if (f === null) { skip(type, "bad_unit"); return; }
      distanceM = td * f;
    } else if (statDistanceM !== null) {
      distanceM = statDistanceM;
    }
    const id = `workout:${start}:${sport}`;
    if (!first(id, type)) return;
    const rec: HealthRecord = { kind: "workout", source: SRC, id, sport, start, end };
    if (distanceM !== undefined) rec.distanceM = distanceM;
    if (avgHr !== null) rec.avgHr = avgHr;
    records.push(rec);
  };

  const onRecord = (attrs: Record<string, string>) => {
    const rawType = attrs.type ?? "";
    const type = shortType(rawType);
    const isSleep = rawType === "HKCategoryTypeIdentifierSleepAnalysis";
    const supported =
      isSleep ||
      rawType === "HKQuantityTypeIdentifierStepCount" ||
      rawType === "HKQuantityTypeIdentifierRestingHeartRate" ||
      rawType === "HKQuantityTypeIdentifierHeartRateVariabilitySDNN" ||
      rawType === "HKQuantityTypeIdentifierBodyMass";
    if (!supported) { ignore(type); return; }
    if (/strava/i.test(attrs.sourceName ?? "")) { skip(type, "strava_not_allowed"); return; }

    const start = appleDateToIso(attrs.startDate);
    const end = appleDateToIso(attrs.endDate);
    if (!start || !end) { skip(type, "bad_time"); return; }

    if (isSleep) {
      // Tylko fazy „zasnął” (Core/Deep/REM/Unspecified i starsze „Asleep”); InBed i Awake pomijamy po cichu.
      const v = attrs.value ?? "";
      if (!/Asleep/.test(v)) { ignore("SleepAnalysis(not asleep)"); return; }
      const s = Date.parse(start), e = Date.parse(end);
      if (e <= s) { skip(type, "bad_value"); return; }
      sleepIntervals.push([s, e]);
      return;
    }

    const value = num(attrs.value);
    if (value === null) { skip(type, "bad_value"); return; }
    const unit = (attrs.unit ?? "").trim();

    switch (rawType) {
      case "HKQuantityTypeIdentifierStepCount": {
        if (unit !== "count" && unit !== "") { skip(type, "bad_unit"); return; }
        if (value < 0) { skip(type, "bad_value"); return; }
        // iPhone i Zegarek liczą te same kroki równolegle: sumujemy per dzień i źródło, a w wyniku bierzemy większe.
        const day = warsawLocalDate(start);
        const key = `${day}|${attrs.sourceName ?? ""}|${start}|${end}|${value}`;
        if (seen.has(key)) { skip(type, "duplicate"); return; }
        seen.add(key);
        let bySource = stepsByDay.get(day);
        if (!bySource) { bySource = new Map(); stepsByDay.set(day, bySource); }
        const src = attrs.sourceName ?? "";
        const cur = bySource.get(src);
        if (cur) {
          cur.count += value;
          if (start < cur.start) cur.start = start;
          if (end > cur.end) cur.end = end;
        } else {
          bySource.set(src, { count: value, start, end });
        }
        return;
      }
      case "HKQuantityTypeIdentifierRestingHeartRate": {
        if (unit !== "count/min" && unit !== "") { skip(type, "bad_unit"); return; }
        const id = `resting_hr:${start}:${value}`;
        if (first(id, type)) records.push({ kind: "resting_hr", source: SRC, id, at: start, bpm: value });
        return;
      }
      case "HKQuantityTypeIdentifierHeartRateVariabilitySDNN": {
        if (unit !== "ms" && unit !== "") { skip(type, "bad_unit"); return; }
        const id = `hrv:${start}:${value}`;
        if (first(id, type)) records.push({ kind: "hrv", source: SRC, id, at: start, ms: value });
        return;
      }
      default: {
        // BodyMass
        const u = unit.toLowerCase();
        if (u !== "kg" && u !== "lb" && u !== "g") { skip(type, "bad_unit"); return; }
        const id = `weight:${start}:${value}${u}`;
        if (first(id, type)) records.push({ kind: "weight", source: SRC, id, at: start, value, unit: u });
      }
    }
  };

  const onWorkoutStat = (attrs: Record<string, string>) => {
    if (!pending) return;
    const t = attrs.type ?? "";
    if (t === "HKQuantityTypeIdentifierHeartRate") {
      const avg = num(attrs.average);
      if (avg !== null && (attrs.unit ?? "count/min") === "count/min") pending.avgHr = avg;
    } else if (t.startsWith("HKQuantityTypeIdentifierDistance")) {
      const sum = num(attrs.sum);
      const u = (attrs.unit ?? "").toLowerCase();
      const f = u === "km" ? 1000 : u === "m" ? 1 : u === "mi" ? MI_TO_M : null;
      if (sum !== null && f !== null && pending.statDistanceM === null) pending.statDistanceM = sum * f;
    }
  };

  const fail = (e: AppleHealthError) => {
    error = error ?? e;
    carry = "";
  };

  return {
    push(chunk: string) {
      if (error) return;
      const buf = carry + chunk;
      // Własne encje w DTD (miliard śmiechów) odrzucamy; my i tak rozwijamy tylko encje standardowe.
      if (buf.includes("<!ENTITY")) { fail("unsafe_dtd"); return; }
      TAG_RE.lastIndex = 0;
      let lastEnd = 0;
      for (let m = TAG_RE.exec(buf); m !== null; m = TAG_RE.exec(buf)) {
        lastEnd = TAG_RE.lastIndex;
        if (m[0].length > limits.maxTagChars) { fail("oversized_tag"); return; }
        const closing = m[1] === "/";
        const name = m[2];
        const rawAttrs = m[3] ?? "";
        if (closing) {
          if (name === "Workout") flushWorkout();
          continue;
        }
        const selfClosing = rawAttrs.endsWith("/");
        if (name === "WorkoutStatistics") { onWorkoutStat(parseAttrs(rawAttrs)); continue; }
        if (++elements > limits.maxElements) { fail("too_many_elements"); return; }
        if (name === "Workout") {
          if (pending && !selfClosing) { fail("bad_nesting"); return; }
          flushWorkout();
          pending = { attrs: parseAttrs(rawAttrs), avgHr: null, statDistanceM: null };
          if (selfClosing) flushWorkout();
        } else {
          onRecord(parseAttrs(rawAttrs));
        }
      }
      const rest = buf.slice(lastEnd);
      const lt = rest.lastIndexOf("<");
      carry = lt >= 0 ? rest.slice(lt) : "";
      if (carry.length > limits.maxTagChars) fail("oversized_tag");
    },

    finish(): AppleHealthParseResult {
      if (error) {
        return { records: [], skipped, skippedOverflow, ignored, error };
      }
      flushWorkout();

      for (const [day, bySource] of stepsByDay) {
        let best: { count: number; start: string; end: string } | null = null;
        for (const v of bySource.values()) if (!best || v.count > best.count) best = v;
        if (best) {
          records.push({ kind: "steps", source: SRC, id: `steps:${day}`, start: best.start, end: best.end, count: Math.round(best.count) });
        }
      }

      sleepIntervals.sort((a, b) => a[0] - b[0]);
      let cur: [number, number] | null = null;
      const sessions: Array<[number, number]> = [];
      for (const iv of sleepIntervals) {
        if (cur && iv[0] <= cur[1] + SLEEP_MERGE_GAP_MS) cur[1] = Math.max(cur[1], iv[1]);
        else { if (cur) sessions.push(cur); cur = [iv[0], iv[1]]; }
      }
      if (cur) sessions.push(cur);
      for (const [s, e] of sessions) {
        const start = new Date(s).toISOString();
        records.push({ kind: "sleep", source: SRC, id: `sleep:${start}`, start, end: new Date(e).toISOString() });
      }

      return { records, skipped, skippedOverflow, ignored };
    },
  };
}

/** Wygodny wariant dla całego tekstu pliku (w aplikacji duże pliki podawaj przez `createAppleHealthParser().push`). */
export function parseAppleHealthExport(xml: string, limits: AppleHealthLimits = APPLE_HEALTH_LIMITS): AppleHealthParseResult {
  const p = createAppleHealthParser(limits);
  p.push(xml);
  return p.finish();
}

/** Largest `export.xml` (uncompressed bytes) the app reads; a multi-year export is typically 100–400 MB. */
export const MAX_APPLE_EXPORT_MB = 1024;

/** The main `export.xml` among ZIP entries (not `export_cda.xml`, not the workout-route GPX files). Picks the shallowest, then largest. */
export function findAppleExportEntry<T extends { name: string; size: number; isDirectory: boolean }>(entries: readonly T[]): T | null {
  const hits = entries.filter((e) => !e.isDirectory && /(^|[\\/])export\.xml$/i.test(e.name));
  hits.sort((a, b) => a.name.split(/[\\/]/).length - b.name.split(/[\\/]/).length || b.size - a.size);
  return hits[0] ?? null;
}
