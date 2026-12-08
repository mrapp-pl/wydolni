// Loads the inputs of the "ramping fast / lighter" plan-week tag and runs them through the core rules (shared by web and phone).
// All numbers come from @wydolni/core; this file only gathers the user's own activities and plan rows.

import { addDays } from "@wydolni/core/local-day";
import { weeklyLoadTotals } from "@wydolni/core/week-observations";
import { type WeekRampTag, plannedWeekLoad, upcomingWeekTag } from "@wydolni/core/week-ramp-tag";
import type { NutritionRepo } from "./nutrition";
import { catalogCodeFromId } from "./plan";

/** Finished weeks of history read before the plan week. */
export const RAMP_LOOKBACK_WEEKS = 4;

/**
 * Tag for the plan week starting on `weekStart` (a Monday), or null when there is nothing to say:
 * no activity log or plan yet, fewer than 3 finished weeks with data, or a planned session without a duration.
 */
export async function loadWeekRampTag(
  nutrition: Pick<NutritionRepo, "activitiesBetween" | "planDaysBetween">,
  weekStart: string,
): Promise<WeekRampTag | null> {
  const first = addDays(weekStart, -7 * RAMP_LOOKBACK_WEEKS);
  const [activities, plan] = await Promise.all([
    nutrition.activitiesBetween(first, addDays(weekStart, -1)),
    nutrition.planDaysBetween(weekStart, addDays(weekStart, 6)),
  ]);
  if (!activities || !plan) return null;
  const finished = weeklyLoadTotals(
    activities.map((a) => ({ date: a.local_date, durationS: a.duration_s ?? 0, rpe: a.rpe, sport: a.sport })),
    first,
    RAMP_LOOKBACK_WEEKS,
  );
  const planned = plannedWeekLoad(
    plan
      .filter((p) => p.status !== "skipped")
      .map((p) => ({ date: p.day, durationS: p.planned_duration_s, unitCode: catalogCodeFromId(p.catalog_unit_id), race: p.race_id !== null })),
  );
  return upcomingWeekTag(finished, planned);
}
