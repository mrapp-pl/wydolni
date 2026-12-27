// Loads the "after the race" review for one activity: finds the race the activity was marked as the result of,
// builds the pacing plan and runs `raceReview` (core). Shared by the web and phone activity detail, so both show the
// same numbers. Null when the activity is not a race result, the plan does not fit, there are no splits or the row is Strava.

import type { Split } from "@wydolni/core/activity-analysis";
import { pacingPlan } from "@wydolni/core/race-plan";
import { raceFacts, raceReview, type RaceReview, type ReviewCheckpoint } from "@wydolni/core/race-review";
import { type GoalsRepo, raceTargetS } from "./goals";
import { raceKm, readPacing, type RaceRow, type RacesRepo } from "./races";

export interface LoadedRaceReview {
  raceName: string;
  review: RaceReview;
}

interface ReviewInput {
  activityId: string;
  source: string;
  splits: readonly Split[];
}

/** The race this activity was marked as the result of; null for Strava rows and activities without splits. */
async function reviewedRace(repo: Pick<RacesRepo, "allResults" | "get">, input: ReviewInput): Promise<RaceRow | null> {
  if (input.source === "strava" || input.splits.length === 0) return null;
  const result = (await repo.allResults()).find((r) => r.activity_id === input.activityId);
  return result ? repo.get(result.race_id) : null;
}

function reviewAgainst(race: RaceRow, targetS: number | null, input: ReviewInput): RaceReview | null {
  const plan = pacingPlan({ distanceKm: raceKm(race), ...(targetS ? { targetS } : {}) });
  if (!plan) return null;
  const gain = readPacing(race.pacing_plan).elevationGainM;
  return raceReview({ splits: input.splits, plan, source: input.source, ...(gain !== undefined ? { profile: { elevationGainM: gain } } : {}) });
}

export async function loadRaceReview(repo: Pick<RacesRepo, "allResults" | "get">, input: ReviewInput): Promise<LoadedRaceReview | null> {
  const race = await reviewedRace(repo, input);
  const review = race ? reviewAgainst(race, race.goal_time_s ?? race.predicted_time_s, input) : null;
  return race && review ? { raceName: race.name, review } : null;
}

export interface LoadedRaceOutcome {
  raceName: string;
  summary: string[];
  /** deviation from the plan for the runner's own target; empty without a target */
  checkpoints: ReviewCheckpoint[];
}

/**
 * The same review for the web panel, which never compares with a forecast: the plan comes only from the target time
 * the runner typed, and without one the card keeps just the facts of the run (halves, where the pace broke).
 */
export async function loadRaceOutcome(
  races: Pick<RacesRepo, "allResults" | "get">,
  goals: Pick<GoalsRepo, "active">,
  input: ReviewInput,
): Promise<LoadedRaceOutcome | null> {
  const race = await reviewedRace(races, input);
  if (!race) return null;
  const targetS = raceTargetS(race, await goals.active());
  if (targetS === null) {
    const facts = raceFacts({ splits: input.splits, distanceKm: raceKm(race), source: input.source });
    return facts ? { raceName: race.name, summary: facts.summary, checkpoints: [] } : null;
  }
  const review = reviewAgainst(race, targetS, input);
  return review ? { raceName: race.name, summary: review.summary, checkpoints: review.checkpoints } : null;
}
