// Polar Flow account export ("download your data": a ZIP of `training-session-*.json`) → workout summaries for the
// import preview (issue #2150). Pure: gets already-parsed JSON per file; no Polar API, no network.
// The shape varies between export versions, so every field is optional and checked by hand. Polar writes local
// times plus `timeZoneOffset` (minutes); we convert to UTC and take the day in Europe/Warsaw like every import.
// Calories are not read: the journal has no column for them.
// Output is the shared `ImportedWorkout`, so duplicates are found with `classifyImportedWorkouts`.

import { warsawDateTimeToIso, warsawLocalDate } from "./activity-model";
import { HEALTH_LIMITS, type ImportedWorkout } from "./health-import";
import { classifyImportedWorkouts, importableExternalIds, summarizeImportClassification, type ImportClassification } from "./import-classify";
import { sportFromKey } from "./sport-map";

const SRC = "polar_export";
/** One session file is a few MB with samples; anything far bigger is not a training session. */
export const POLAR_MAX_FILE_BYTES = 20 * 1024 * 1024;

export type PolarSkipReason = "not_a_session" | "bad_time" | "bad_duration" | "out_of_range" | "duplicate" | "too_big" | "bad_json";

export interface PolarSkip {
  name: string;
  reason: PolarSkipReason;
}

export interface PolarSession extends ImportedWorkout {
  title: string | null;
  maxHr: number | null;
}

export interface PolarParseResult {
  sessions: PolarSession[];
  skipped: PolarSkip[];
}

/** `training-session-2026-12-01-123456-....json`, also inside a path. */
export function isPolarSessionFile(name: string): boolean {
  const base = (name.split(/[\\/]/).pop() ?? name).toLowerCase();
  return /^training-session-.*\.json$/.test(base);
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown): number | null => {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

/**
 * ISO-8601 duration `PT1H2M3.5S` → seconds. Some export versions write a number instead: seconds, or milliseconds
 * when it is longer than the longest workout we accept in seconds (`HEALTH_LIMITS.workoutSeconds.max`, 48 h).
 */
export function polarDurationSeconds(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) && v >= 0 ? (v > HEALTH_LIMITS.workoutSeconds.max ? v / 1000 : v) : null;
  if (typeof v !== "string") return null;
  const m = /^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(v.trim());
  if (!m || v.trim() === "P" || v.trim() === "PT") return null;
  const [d, h, mi, s] = [m[1], m[2], m[3], m[4]].map((x) => (x === undefined ? 0 : Number(x)));
  return d! * 86_400 + h! * 3600 + mi! * 60 + s!;
}

/**
 * Local `2026-12-01T07:00:00.000` + offset minutes → UTC ISO; a time with its own zone is taken as given. Without an
 * offset the local time is read as Europe/Warsaw (the app's zone), never as UTC.
 */
function utcIso(local: unknown, offsetMin: number | null): string | null {
  if (typeof local !== "string") return null;
  const t = local.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(t)) return null;
  if (/(Z|[+-]\d{2}:?\d{2})$/.test(t)) {
    const ms = Date.parse(t);
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
  }
  const ms = Date.parse(`${t}Z`);
  if (!Number.isFinite(ms)) return null;
  if (offsetMin === null) return warsawDateTimeToIso(t.slice(0, 10), t.slice(11, 16));
  return new Date(ms - offsetMin * 60_000).toISOString();
}

/** Parses picked session files (name + parsed JSON, or `null` when the JSON was unreadable). */
export function parsePolarSessions(files: ReadonlyArray<{ name: string; json: unknown; bytes?: number }>): PolarParseResult {
  const sessions: PolarSession[] = [];
  const skipped: PolarSkip[] = [];
  const seen = new Set<string>();
  for (const f of files) {
    const skip = (reason: PolarSkipReason) => skipped.push({ name: f.name, reason });
    if (f.bytes !== undefined && f.bytes > POLAR_MAX_FILE_BYTES) { skip("too_big"); continue; }
    if (f.json === null) { skip("bad_json"); continue; }
    const s = f.json;
    if (!isObj(s)) { skip("not_a_session"); continue; }
    const exercises = Array.isArray(s.exercises) ? s.exercises.filter(isObj) : [];
    const first = exercises[0] ?? {};
    const hr = isObj(first.heartRate) ? first.heartRate : {};
    const offset = num(s.timeZoneOffset ?? s.timezoneOffset ?? first.timezoneOffset ?? first.timeZoneOffset);
    const startIso = utcIso(s.startTime ?? first.startTime, offset);
    if (!startIso) { skip(s.startTime === undefined && first.startTime === undefined ? "not_a_session" : "bad_time"); continue; }
    let durationS = polarDurationSeconds(s.duration ?? first.duration);
    if (durationS === null) {
      const stop = utcIso(s.stopTime ?? first.stopTime, offset);
      durationS = stop ? (Date.parse(stop) - Date.parse(startIso)) / 1000 : null;
    }
    if (durationS === null || !(durationS > 0)) { skip("bad_duration"); continue; }
    if (durationS < HEALTH_LIMITS.workoutSeconds.min || durationS > HEALTH_LIMITS.workoutSeconds.max) { skip("out_of_range"); continue; }
    const distance = num(s.distance ?? first.distance);
    const distanceM = distance !== null && distance > 0 && distance <= HEALTH_LIMITS.workoutDistanceM.max ? Math.round(distance) : null;
    const avg = num(s.averageHeartRate ?? hr.avg);
    const max = num(s.maximumHeartRate ?? hr.max);
    // HEALTH_LIMITS has one heart-rate range (30–230 bpm); it covers both the average and the maximum
    const inHr = (v: number | null) => (v !== null && v >= HEALTH_LIMITS.avgHr.min && v <= HEALTH_LIMITS.avgHr.max ? Math.round(v) : null);
    const externalId = `polar:${startIso}`;
    if (seen.has(externalId)) { skip("duplicate"); continue; }
    seen.add(externalId);
    const name = typeof s.name === "string" && s.name.trim() !== "" ? s.name.trim().slice(0, 120) : null;
    sessions.push({
      source: SRC,
      externalId,
      sport: sportFromKey(s.sport ?? first.sport),
      day: warsawLocalDate(startIso),
      startIso,
      durationS: Math.round(durationS),
      distanceM,
      avgHr: inHr(avg),
      maxHr: inHr(max),
      title: name,
    });
  }
  sessions.sort((a, b) => a.startIso.localeCompare(b.startIso));
  return { sessions, skipped };
}

/** A journal row as far as the duplicate check needs it. */
export interface JournalRowForPolar {
  id: string;
  started_at: string;
  distance_m: number | null;
  external_id: string | null;
}

/**
 * New / duplicate / to-check for the preview. A session already saved from Polar (same `external_id`) is a duplicate
 * even without a distance; the rest goes through the shared start-time/distance check against the journal.
 */
export function classifyPolarSessions(sessions: readonly PolarSession[], journal: readonly JournalRowForPolar[]): ImportClassification {
  const saved = new Map(journal.filter((a) => a.external_id).map((a) => [a.external_id as string, a.id]));
  const rest = classifyImportedWorkouts(
    sessions.filter((s) => !saved.has(s.externalId)),
    journal.map((a) => ({ id: a.id, startedAt: a.started_at, distanceM: a.distance_m })),
  );
  const again = sessions
    .filter((s) => saved.has(s.externalId))
    .map((s) => ({ externalId: s.externalId, status: "duplicate" as const, matchId: saved.get(s.externalId) as string }));
  const counts = { ...rest.counts, duplicate: rest.counts.duplicate + again.length };
  return { rows: [...rest.rows, ...again], counts, summary: summarizeImportClassification(counts) };
}

/** How many of the sessions about to be saved have a sport we do not know: the preview says they become "other". */
export function unknownSportCount(sessions: readonly PolarSession[], classification: ImportClassification): number {
  const saved = new Set(importableExternalIds(classification));
  return sessions.filter((s) => s.sport === "other" && saved.has(s.externalId)).length;
}
