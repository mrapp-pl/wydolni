// Which planned session does a logged run belong to? Pure rules (no AI). The run's own day comes first, then the day
// before and the day after. A session fits by distance or by time — a treadmill's distance is often off while its time is
// right, and some sessions have only a time. A session another run is already linked to is taken, so two runs of one day
// go to two sessions. The caller links a same-day match and only asks about a neighbouring day.

import { addDays } from "./calendar";
import type { AdaptDay } from "./plan-adapt";

/** Relative tolerance of the run vs. the planned session (distance or time), e.g. 0.3 = ±30 %. */
export const PLAN_MATCH_TOLERANCE = 0.3;
/** Never stricter than these windows, so short sessions are not rejected over a few hundred metres or minutes. */
export const PLAN_MATCH_MIN_WINDOW_KM = 1;
export const PLAN_MATCH_MIN_WINDOW_S = 5 * 60;

export interface PlanMatchActivity {
  /** Local day, `YYYY-MM-DD`. */
  date: string;
  distanceKm: number;
  durationS: number;
}

export interface PlanMatchOptions {
  /** Ids of sessions already linked to another run. */
  taken?: ReadonlySet<string>;
  /** Days that have another run of their own: their unticked session most likely belongs to that run. */
  busyDates?: ReadonlySet<string>;
}

export interface PlanMatch<T> {
  session: T;
  /** The session's day relative to the run: 0 = the same day, -1 = planned a day earlier, 1 = planned for the next day. */
  dayShift: -1 | 0 | 1;
}

/** How far the run is from the plan (0 = exact), or null when it is out of tolerance or cannot be compared. */
function gapOf(done: number, planned: number, minWindow: number): number | null {
  if (!(done > 0) || !(planned > 0)) return null;
  const diff = Math.abs(done - planned);
  return diff <= Math.max(minWindow, planned * PLAN_MATCH_TOLERANCE) ? diff / planned : null;
}

function fit(activity: PlanMatchActivity, d: AdaptDay): number | null {
  const gaps = [gapOf(activity.distanceKm, d.distanceKm, PLAN_MATCH_MIN_WINDOW_KM), gapOf(activity.durationS, d.durationS, PLAN_MATCH_MIN_WINDOW_S)].filter((g) => g !== null);
  return gaps.length > 0 ? Math.min(...gaps) : null;
}

/** The planned session the run most likely belongs to, or null. Races and skipped days are never matched, and a run on a race day is not taken for a neighbour's session. */
export function matchPlannedSession<T extends AdaptDay>(activity: PlanMatchActivity, plan: readonly T[], options: PlanMatchOptions = {}): PlanMatch<T> | null {
  const raceDay = plan.some((d) => d.kind === "race" && d.date === activity.date);
  for (const dayShift of raceDay ? ([0] as const) : ([0, -1, 1] as const)) {
    const date = addDays(activity.date, dayShift);
    if (dayShift !== 0 && options.busyDates?.has(date)) continue;
    let best: { session: T; gap: number } | null = null;
    for (const session of plan) {
      if (session.date !== date || session.kind !== "run" || options.taken?.has(session.id)) continue;
      // A session ticked before the import still needs its run; on a neighbouring day a ticked one was done that day.
      if (session.status === "skipped" || (dayShift !== 0 && session.status !== "planned")) continue;
      const gap = fit(activity, session);
      if (gap === null) continue;
      if (best === null || gap < best.gap || (gap === best.gap && session.id < best.session.id)) best = { session, gap };
    }
    if (best) return { session: best.session, dayShift };
  }
  return null;
}

/**
 * Same-day matches for many runs at once (a batch import): the closest pairs are linked first, each session and each
 * run once. Returns run id → session.
 */
export function matchRunsToPlan<T extends AdaptDay>(runs: readonly (PlanMatchActivity & { id: string })[], plan: readonly T[], taken: ReadonlySet<string> = new Set()): Map<string, T> {
  const byDate = new Map<string, T[]>();
  for (const d of plan) if (d.kind === "run" && d.status !== "skipped" && !taken.has(d.id)) byDate.set(d.date, [...(byDate.get(d.date) ?? []), d]);
  const pairs = runs
    .flatMap((run) => (byDate.get(run.date) ?? []).map((session) => ({ run, session, gap: fit(run, session) })))
    .filter((p): p is typeof p & { gap: number } => p.gap !== null)
    .sort((a, b) => a.gap - b.gap || a.run.id.localeCompare(b.run.id) || a.session.id.localeCompare(b.session.id));
  const out = new Map<string, T>();
  const used = new Set<string>();
  for (const { run, session } of pairs) {
    if (out.has(run.id) || used.has(session.id)) continue;
    out.set(run.id, session);
    used.add(session.id);
  }
  return out;
}
