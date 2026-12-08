// Maps an activity row to the input of `efficiencyVsRecent` (core). Shared by the web and phone activity detail.

import { isRunLike } from "@wydolni/core/activity-model";
import type { EfficiencyRun } from "@wydolni/core/efficiency-factor";
import type { ActivityRow } from "./activities";

/** Null for Strava rows (never analysed), non-running sports and rows without distance, duration or average heart rate. */
export function efficiencyRunOf(a: ActivityRow): EfficiencyRun | null {
  if (a.source === "strava" || !isRunLike(a.sport)) return null;
  if (a.distance_m === null || a.duration_s === null || a.avg_hr === null) return null;
  return { date: a.local_date, distanceM: a.distance_m, durationS: a.duration_s, avgHeartRateBpm: a.avg_hr };
}
