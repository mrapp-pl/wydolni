// "How long since the last hard session?" — a plain fact for the Today readiness card, no score.
// Hard = the shared `isLongOrHardSession` rule (recovery-meal.ts). Hours come from absolute times (activity end =
// start + moving duration), so a daylight-saving change never adds or drops an hour; the day is named in Warsaw time.

import { todayLocal } from "./calendar";
import { isLongOrHardSession } from "./recovery-meal";

export const LAST_HARD_SESSION = {
  /** only sessions that ended within this many hours are mentioned */
  maxHours: 96,
} as const;

export interface HardSessionInput {
  /** ISO start time (UTC or with offset) */
  startedAt: string;
  /** moving time, seconds; activities without it are ignored */
  durationS: number | null;
  distanceKm?: number | null;
  /** perceived effort 1–10 */
  rpe?: number | null;
}

export interface LastHardSession {
  /** whole hours since the session ended (0 … `maxHours`) */
  hoursAgo: number;
  /** local day (Europe/Warsaw) the session ended, `YYYY-MM-DD` */
  day: string;
  durationMin: number;
}

/** The latest long or hard session that ended in the last `maxHours` hours before `now`, or null. */
export function lastHardSession(activities: readonly HardSessionInput[], now: Date): LastHardSession | null {
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) return null;
  let best: { endMs: number; durationMin: number } | null = null;
  for (const a of activities) {
    const startMs = Date.parse(a.startedAt);
    if (!Number.isFinite(startMs) || a.durationS === null || !Number.isFinite(a.durationS) || a.durationS <= 0) continue;
    const durationMin = a.durationS / 60;
    if (!isLongOrHardSession({ startMin: 0, durationMin, distanceKm: a.distanceKm ?? null, rpe: a.rpe ?? null })) continue;
    const endMs = startMs + a.durationS * 1000;
    const hours = (nowMs - endMs) / 3_600_000;
    if (hours < 0 || hours > LAST_HARD_SESSION.maxHours) continue;
    if (best === null || endMs > best.endMs) best = { endMs, durationMin };
  }
  if (best === null) return null;
  return {
    hoursAgo: Math.round((nowMs - best.endMs) / 3_600_000),
    day: todayLocal(new Date(best.endMs)),
    durationMin: Math.round(best.durationMin),
  };
}
