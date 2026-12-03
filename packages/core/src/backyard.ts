// "Backyard ultra" (a new loop every full hour): loop length and loop time -> required pace, rest per loop and
// distance after N hours. Pure arithmetic, no advice. Times are whole seconds (via formatDuration/formatPace elsewhere).
// Import: `@wydolni/core/backyard`.

export const BACKYARD_DEFAULT_LOOP_KM = 6.7;
export const BACKYARD_LOOP_PERIOD_S = 3600;
export const BACKYARD_MIN_LOOP_KM = 0.5;
export const BACKYARD_MAX_LOOP_KM = 10;
export const BACKYARD_MAX_LOOPS = 100;

export type BackyardIssue = "loop_km" | "loop_time" | "loops";

export interface BackyardPlan {
  loopKm: number;
  loopSeconds: number;
  /** required pace on a loop [s/km], rounded to a whole second */
  paceSPerKm: number;
  /** time left of the hour after finishing a loop [s]; <= 0 means the loop does not fit in the hour */
  restSeconds: number;
  /** false when `restSeconds` <= 0 */
  fits: boolean;
  loops: number;
  /** distance after `loops` completed loops [km], two decimals */
  totalKm: number;
  /** time of the last finish counted from the start [s]: (loops - 1) hours + one loop */
  lastFinishSeconds: number;
}

/** Plan for `loops` completed loops (1-100); a reason instead of an exception for bad input. */
export function backyardPlan(input: { loopKm: number; loopSeconds: number; loops: number }): BackyardPlan | { issue: BackyardIssue } {
  const { loopKm, loopSeconds, loops } = input;
  if (!Number.isFinite(loopKm) || loopKm < BACKYARD_MIN_LOOP_KM || loopKm > BACKYARD_MAX_LOOP_KM) return { issue: "loop_km" };
  if (!Number.isFinite(loopSeconds) || loopSeconds <= 0) return { issue: "loop_time" };
  if (!Number.isInteger(loops) || loops < 1 || loops > BACKYARD_MAX_LOOPS) return { issue: "loops" };
  const seconds = Math.round(loopSeconds);
  const restSeconds = BACKYARD_LOOP_PERIOD_S - seconds;
  return {
    loopKm,
    loopSeconds: seconds,
    paceSPerKm: Math.round(seconds / loopKm),
    restSeconds,
    fits: restSeconds > 0,
    loops,
    totalKm: Math.round(loopKm * loops * 100) / 100,
    lastFinishSeconds: (loops - 1) * BACKYARD_LOOP_PERIOD_S + seconds,
  };
}

export const isBackyardIssue = (v: BackyardPlan | { issue: BackyardIssue }): v is { issue: BackyardIssue } => "issue" in v;
