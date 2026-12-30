// "Last hard session": how many whole hours ago the latest long or hard session ended. One plain fact for the Today
// readiness card — no score. The rule for "long or hard" is the shared `isLongOrHardSession`; time is Europe/Warsaw.

import { warsawLocalDate } from "./activity-model";
import { isLongOrHardSession } from "./recovery-meal";

/** A walk or a hike is never "a long or hard training", however long it took. */
const NOT_TRAINING = new Set(["walk", "hike"]);

/** The line is shown only for a session that ended within this many days. */
export const LAST_HARD_SESSION_DAYS = 4;

export interface HardSessionInput {
  /** ISO instant of the start */
  startedAt: string;
  durationS: number | null;
  distanceKm?: number | null;
  rpe?: number | null;
  sport?: string;
  /** false when the clock time is only a placeholder (`hasKnownStartTime`); then only the day is used */
  timeKnown?: boolean;
}

export interface LastHardSession {
  /** whole hours since the end of the session (rounded); null when the time is not known or it has just ended */
  hoursAgo: number | null;
  /** Warsaw local date of the end, `YYYY-MM-DD` */
  endDay: string;
  /** days between the end day and `now`'s local day (0 = today) */
  daysAgo: number;
  /** ISO weekday of the end day, 1 = Monday … 7 = Sunday */
  weekday: number;
  durationMin: number;
  sport?: string;
}

const DAY_MS = 86_400_000;

function dayNumber(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y!, m! - 1, d!) / DAY_MS;
}

/**
 * The latest long or hard session that ended in the last 4 days, or null. Sessions without a duration, without a valid
 * start, or ending after `now` are ignored. Hours come from real instants, so a clock change does not shift them.
 * A session typed without a time still counts for its day (also today, before the placeholder time), but has no hours.
 */
export function lastHardSession(sessions: readonly HardSessionInput[], now: Date): LastHardSession | null {
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) return null;
  const today = warsawLocalDate(now.toISOString());
  let best: { endMs: number; s: HardSessionInput } | null = null;
  for (const s of sessions) {
    const startMs = Date.parse(s.startedAt);
    if (!Number.isFinite(startMs) || typeof s.durationS !== "number" || !Number.isFinite(s.durationS) || s.durationS <= 0) continue;
    if (s.sport !== undefined && NOT_TRAINING.has(s.sport)) continue;
    const durationMin = s.durationS / 60;
    if (!isLongOrHardSession({ startMin: 0, durationMin, distanceKm: s.distanceKm, rpe: s.rpe, sport: s.sport })) continue;
    const known = s.timeKnown !== false;
    if (!known && warsawLocalDate(s.startedAt) > today) continue;
    const endMs = known ? startMs + s.durationS * 1000 : Math.min(startMs, nowMs);
    if (endMs > nowMs || nowMs - endMs > LAST_HARD_SESSION_DAYS * DAY_MS) continue;
    if (!best || endMs > best.endMs) best = { endMs, s };
  }
  if (!best) return null;
  const endDay = warsawLocalDate(new Date(best.endMs).toISOString());
  const hours = Math.round((nowMs - best.endMs) / 3_600_000);
  return {
    hoursAgo: best.s.timeKnown === false || hours === 0 ? null : hours,
    endDay,
    daysAgo: dayNumber(today) - dayNumber(endDay),
    weekday: ((dayNumber(endDay) + 3) % 7) + 1,
    durationMin: Math.round((best.s.durationS ?? 0) / 60),
    sport: best.s.sport,
  };
}
