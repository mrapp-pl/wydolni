// The activity list of a Garmin account export ("Export Your Data"): `*_summarizedActivities.json`. The FIT files in the
// archive carry no name, so without this list every imported workout would be just "Bieg". Matched by start time,
// because the FIT file names hold an upload id, not the activity id. Pure; no I/O and no Garmin API.

import type { ActivitySport } from "./activity-model";
import { fitRpe, garminActivityType } from "./activity-garmin";

export interface GarminActivityMeta {
  startMs: number;
  name: string | null;
  /** null when we do not know the type (the file's own sport is kept then) */
  sport: ActivitySport | null;
  /** effort rating on the app's 1–10 scale */
  rpe: number | null;
}

const TITLE_MAX = 200;
/** The list and the file come from the same watch, so the starts differ by rounding only. */
const START_TOLERANCE_MS = 60_000;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function isGarminActivityList(path: string): boolean {
  return /summarizedactivities\.json$/i.test(path.trim());
}

/** Rows of the list, wherever the export wraps them (`[{ summarizedActivitiesExport: [...] }]` or a plain array). */
function rowsOf(json: unknown): unknown[] {
  if (isObj(json)) return Array.isArray(json.summarizedActivitiesExport) ? json.summarizedActivitiesExport : [];
  if (!Array.isArray(json)) return [];
  return json.flatMap((item) => (isObj(item) && Array.isArray(item.summarizedActivitiesExport) ? (item.summarizedActivitiesExport as unknown[]) : [item]));
}

const text = (v: unknown): string | null => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, TITLE_MAX).trim() || null : null);

export function parseGarminActivityList(json: unknown): GarminActivityMeta[] {
  const out: GarminActivityMeta[] = [];
  for (const row of rowsOf(json)) {
    if (!isObj(row)) continue;
    const startMs = [row.beginTimestamp, row.startTimeGmt].find((v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0);
    if (startMs === undefined) continue;
    const sport = typeof row.activityType === "string" ? garminActivityType(row.activityType) : "other";
    out.push({ startMs, name: text(row.name), sport: sport === "other" ? null : sport, rpe: fitRpe(row.workoutRpe) });
  }
  return out;
}

/** Lookup by start time: the closest listed activity within a minute. */
export function garminActivityIndex(list: readonly GarminActivityMeta[]) {
  const buckets = new Map<number, GarminActivityMeta[]>();
  const keyOf = (ms: number) => Math.floor(ms / START_TOLERANCE_MS);
  for (const meta of list) {
    const key = keyOf(meta.startMs);
    buckets.set(key, [...(buckets.get(key) ?? []), meta]);
  }
  return {
    find(startedAt: string): GarminActivityMeta | null {
      const ms = Date.parse(startedAt);
      if (!Number.isFinite(ms)) return null;
      const key = keyOf(ms);
      let best: GarminActivityMeta | null = null;
      for (const k of [key - 1, key, key + 1]) {
        for (const meta of buckets.get(k) ?? []) {
          const gap = Math.abs(meta.startMs - ms);
          if (gap <= START_TOLERANCE_MS && (!best || gap < Math.abs(best.startMs - ms))) best = meta;
        }
      }
      return best;
    },
  };
}
