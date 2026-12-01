// Distance goal: how many whole weeks of running at a steady weekly distance are needed to reach a total
// (e.g. "1000 km this year", "a 500 km pair of shoes"). Plain arithmetic, no training advice.

export const DISTANCE_GOAL_RANGE = {
  goalKm: { min: 10, max: 100000 },
  doneKm: { min: 0, max: 100000 },
  weeklyKm: { min: 1, max: 300 },
} as const;

export interface DistanceGoalResult {
  remainingKm: number;
  weeks: number;
  percentDone: number;
}

/** null out of range or when done is above the goal; weeks are rounded up (the last week may be shorter). */
export function distanceGoal(goalKm: number, doneKm: number, weeklyKm: number): DistanceGoalResult | null {
  const r = DISTANCE_GOAL_RANGE;
  if (!Number.isFinite(goalKm) || goalKm < r.goalKm.min || goalKm > r.goalKm.max) return null;
  if (!Number.isFinite(doneKm) || doneKm < r.doneKm.min || doneKm > r.doneKm.max || doneKm > goalKm) return null;
  if (!Number.isFinite(weeklyKm) || weeklyKm < r.weeklyKm.min || weeklyKm > r.weeklyKm.max) return null;
  const remainingKm = goalKm - doneKm;
  return { remainingKm, weeks: Math.ceil(remainingKm / weeklyKm), percentDone: (doneKm / goalKm) * 100 };
}
