// Which goal cards the race hub shows (web and phone share this gate): marathon "dress rehearsal" or the goal check
// for 3-25 km. Pure function over the user's own logged runs; the numbers come from the two core functions.

import { goalCheck, type GoalCheck } from "./goal-check";
import { longRunReadiness, type LongRunInput, type LongRunReadiness } from "./long-run-readiness";

export interface RaceGoalCardsInput {
  priority: string;
  finished: boolean;
  goalS: number | null;
  distanceKm: number;
  /** days to the race (negative after it) */
  days: number;
  today: string;
  runs: readonly LongRunInput[];
}

export interface RaceGoalCards {
  readiness: LongRunReadiness | null;
  goalCheck: GoalCheck | null;
}

/** Marathon with goal A, 8 weeks or less to go -> readiness; other distances up to 25 km with a goal and a future start -> goal check. */
export function raceGoalCards(input: RaceGoalCardsInput): RaceGoalCards {
  const { priority, finished, goalS, distanceKm, days, today, runs } = input;
  const readiness =
    priority === "A" && !finished && goalS && Math.abs(distanceKm - 42.195) < 0.5 && days > 0 && days <= 56
      ? longRunReadiness(runs, goalS, today)
      : null;
  const check = !finished && goalS && days > 0 && distanceKm <= 25 ? goalCheck(runs, { distanceKm, timeS: goalS }, today) : null;
  return { readiness, goalCheck: check };
}
