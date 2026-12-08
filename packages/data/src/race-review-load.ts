// Loads the "after the race" review for one activity: finds the race the activity was marked as the result of,
// builds the pacing plan and runs `raceReview` (core). Shared by the web and phone activity detail, so both show the
// same numbers. Null when the activity is not a race result, the plan does not fit, there are no splits or the row is Strava.

import type { Split } from "@wydolni/core/activity-analysis";
import { pacingPlan } from "@wydolni/core/race-plan";
import { raceReview, type RaceReview } from "@wydolni/core/race-review";
import { readPacing, type RacesRepo } from "./races";

export interface LoadedRaceReview {
  raceName: string;
  review: RaceReview;
}

export async function loadRaceReview(
  repo: Pick<RacesRepo, "allResults" | "get">,
  input: { activityId: string; source: string; splits: readonly Split[] },
): Promise<LoadedRaceReview | null> {
  if (input.source === "strava" || input.splits.length === 0) return null;
  const result = (await repo.allResults()).find((r) => r.activity_id === input.activityId);
  const race = result ? await repo.get(result.race_id) : null;
  if (!race) return null;
  const targetS = race.goal_time_s ?? race.predicted_time_s ?? undefined;
  const plan = pacingPlan({ distanceKm: race.distance_m / 1000, ...(targetS ? { targetS } : {}) });
  if (!plan) return null;
  const gain = readPacing(race.pacing_plan).elevationGainM;
  const review = raceReview({ splits: input.splits, plan, source: input.source, ...(gain !== undefined ? { profile: { elevationGainM: gain } } : {}) });
  return review ? { raceName: race.name, review } : null;
}
