// Rekordy życiowe z listy aktywności (czysta logika, bez AI). Strava nie wchodzi nigdy (zasady danych).
import { findLikelyDuplicates } from "./activity-duplicates";
import { groupByWeek, isRunLike, type ActivitySport } from "./activity-model";

export interface RecordActivity {
  id: string;
  local_date: string;
  started_at: string;
  sport: ActivitySport;
  distance_m: number | null;
  duration_s: number | null;
  /** `strava` = pomijane */
  source?: string | null;
  /** przewyższenie (m), gdy znane — dla małej wygranej „najwięcej w górę” (#2231) */
  elevation_gain_m?: number | null;
}

/** Dystanse rekordów w km: 1, 5, 10, półmaraton, maraton. */
export const RECORD_DISTANCES = [
  { id: "1k", km: 1 },
  { id: "5k", km: 5 },
  { id: "10k", km: 10 },
  { id: "hm", km: 21.0975 },
  { id: "marathon", km: 42.195 },
] as const;
export type RecordDistanceId = (typeof RECORD_DISTANCES)[number]["id"];

/** Aktywność liczy się do dystansu, gdy jej długość mieści się w −1% / +3% (bieg z zapasem GPS). */
export const RECORD_TOLERANCE = { below: 0.01, above: 0.03 } as const;

export interface DistanceRecord {
  id: RecordDistanceId;
  activityId: string;
  date: string;
  durationS: number;
}

export interface PersonalRecords {
  distances: DistanceRecord[];
  longest: { activityId: string; date: string; distanceM: number } | null;
  bestWeek: { weekStart: string; distanceM: number } | null;
}

function eligible(a: RecordActivity): a is RecordActivity & { distance_m: number; duration_s: number } {
  return (
    a.source !== "strava" &&
    isRunLike(a.sport) &&
    a.sport !== "walk" &&
    a.sport !== "hike" &&
    a.distance_m !== null &&
    a.distance_m > 0 &&
    a.duration_s !== null &&
    a.duration_s > 0
  );
}

/** Rekordy z całych aktywności (nie z odcinków): najszybszy bieg na każdym dystansie, najdłuższy i najlepszy tydzień. */
export function personalRecords(activities: readonly RecordActivity[]): PersonalRecords {
  const runs = activities.filter(eligible);
  const distances: DistanceRecord[] = [];
  for (const d of RECORD_DISTANCES) {
    const m = d.km * 1000;
    let best: (typeof runs)[number] | null = null;
    for (const a of runs) {
      if (a.distance_m < m * (1 - RECORD_TOLERANCE.below) || a.distance_m > m * (1 + RECORD_TOLERANCE.above)) continue;
      if (!best || a.duration_s < best.duration_s) best = a;
    }
    if (best) distances.push({ id: d.id, activityId: best.id, date: best.local_date, durationS: best.duration_s });
  }
  let longest: PersonalRecords["longest"] = null;
  for (const a of runs) {
    if (!longest || a.distance_m > longest.distanceM) longest = { activityId: a.id, date: a.local_date, distanceM: a.distance_m };
  }
  let bestWeek: PersonalRecords["bestWeek"] = null;
  for (const w of groupByWeek(runs)) {
    if (!bestWeek || w.distanceM > bestWeek.distanceM) bestWeek = { weekStart: w.weekStart, distanceM: w.distanceM };
  }
  return { distances, longest, bestWeek };
}

/** Czy aktywność `activity` jest rekordem na swoim dystansie (do plakietki „PB” przy zapisie). */
export function isDistanceRecord(activity: RecordActivity, all: readonly RecordActivity[]): RecordDistanceId | null {
  const found = personalRecords(all).distances.find((r) => r.activityId === activity.id);
  return found?.id ?? null;
}

/** Distances shown on the progression timeline (the marathon is too rare to draw a line from). */
export const TIMELINE_DISTANCES = ["1k", "5k", "10k", "hm"] as const satisfies readonly RecordDistanceId[];

export interface PrTimelinePoint {
  activityId: string;
  date: string;
  durationS: number;
}

/**
 * How the best time at one distance improved over the years: oldest first, one point per run that was strictly
 * faster than every earlier one. Same eligibility and distance tolerance as `personalRecords` (no Strava). Likely
 * duplicates of one workout (see `findLikelyDuplicates`) are collapsed first, keeping the earlier-listed copy,
 * so a doubled import never adds a point.
 */
export function prTimeline(activities: readonly RecordActivity[], distance: RecordDistanceId): PrTimelinePoint[] {
  const km = RECORD_DISTANCES.find((d) => d.id === distance)!.km;
  const m = km * 1000;
  const runs = activities
    .filter(eligible)
    .filter((a) => a.distance_m >= m * (1 - RECORD_TOLERANCE.below) && a.distance_m <= m * (1 + RECORD_TOLERANCE.above));
  const dropped = new Set(
    findLikelyDuplicates(runs.map((a) => ({ id: a.id, startedAt: a.started_at, distanceM: a.distance_m }))).map((p) => p.b.id),
  );
  const ordered = runs
    .filter((a) => !dropped.has(a.id))
    .sort((a, b) => (a.started_at < b.started_at ? -1 : a.started_at > b.started_at ? 1 : a.id.localeCompare(b.id)));
  const points: PrTimelinePoint[] = [];
  let best = Infinity;
  for (const a of ordered) {
    if (a.duration_s < best) {
      best = a.duration_s;
      points.push({ activityId: a.id, date: a.local_date, durationS: a.duration_s });
    }
  }
  return points;
}
