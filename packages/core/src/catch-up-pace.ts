// Catch-up pace: after a slow start or a stop, the pace needed on the rest of the course to still hit the goal.
// pace = remaining time / remaining distance. Pure arithmetic, no data.

/** Speed-up versus the original plan above which the result is flagged as unrealistic. */
export const CATCH_UP_REALISTIC_SPEEDUP = 0.05;

export type CatchUpStatus = "ok" | "finished" | "pastGoal";

export interface CatchUpResult {
  /** "finished": point reached is the finish; "pastGoal": elapsed time is already at or over the goal. */
  status: CatchUpStatus;
  remainingKm: number;
  /** goal time minus elapsed time [s], never below 0 */
  remainingSeconds: number;
  /** goal pace over the full distance [s/km] */
  plannedPaceSecPerKm: number;
  /** pace needed on the rest of the course [s/km]; null unless status is "ok" */
  requiredPaceSecPerKm: number | null;
  /** required minus planned pace [s/km]: negative = must run faster; null unless status is "ok" */
  gapSecPerKm: number | null;
  /** true when the required speed-up is within CATCH_UP_REALISTIC_SPEEDUP of the plan; null unless status is "ok" */
  realistic: boolean | null;
}

/**
 * Goal time [s], distance [km], time elapsed [s] and kilometre reached → required pace on the rest.
 * null for non-finite or out-of-range input (reached must be within 0..distance, elapsed ≥ 0).
 */
export function catchUpPace(goalSeconds: number, distanceKm: number, elapsedSeconds: number, reachedKm: number): CatchUpResult | null {
  if (![goalSeconds, distanceKm, elapsedSeconds, reachedKm].every(Number.isFinite)) return null;
  if (goalSeconds <= 0 || distanceKm <= 0 || elapsedSeconds < 0 || reachedKm < 0 || reachedKm > distanceKm) return null;
  const remainingKm = distanceKm - reachedKm;
  const remainingSeconds = Math.max(0, goalSeconds - elapsedSeconds);
  const plannedPaceSecPerKm = goalSeconds / distanceKm;
  const base = { remainingKm, remainingSeconds, plannedPaceSecPerKm };
  if (remainingKm === 0) return { status: "finished", ...base, requiredPaceSecPerKm: null, gapSecPerKm: null, realistic: null };
  if (remainingSeconds === 0) return { status: "pastGoal", ...base, requiredPaceSecPerKm: null, gapSecPerKm: null, realistic: null };
  const required = remainingSeconds / remainingKm;
  return {
    status: "ok",
    ...base,
    requiredPaceSecPerKm: required,
    gapSecPerKm: required - plannedPaceSecPerKm,
    realistic: required >= plannedPaceSecPerKm * (1 - CATCH_UP_REALISTIC_SPEEDUP),
  };
}
