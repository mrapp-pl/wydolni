// Hill repeats: slope-adjusted pace per rep, vertical gain and total session time.
// Reuses slopePace (Minetti cost model). Plain arithmetic on user numbers; not a training recommendation.

import { slopePace } from "./treadmill";

export const HILL_REPEATS_RANGE = {
  gradePercent: { min: 0, max: 30 },
  repeatM: { min: 20, max: 2000 },
  reps: { min: 1, max: 30 },
  flatPaceSPerKm: { min: 120, max: 900 },
  jogPaceSPerKm: { min: 180, max: 1800 },
} as const;

export interface HillRepeatsInput {
  /** slope of the hill, rise over run in % */
  gradePercent: number;
  /** length of one repeat measured along the slope [m] */
  repeatMeters: number;
  reps: number;
  /** flat pace for the same effort [s/km] */
  flatPaceSPerKm: number;
  /** pace of the jog back down [s/km]; the jog is a flat-effort estimate, with no downhill speed-up */
  jogPaceSPerKm: number;
}

export interface HillRepeatsResult {
  /** pace on the slope [s/km], whole seconds */
  repPaceSPerKm: number;
  repSeconds: number;
  jogSeconds: number;
  /** vertical metres gained in one repeat, rounded to 1 m */
  gainPerRepM: number;
  /** vertical metres over all repeats, rounded to 1 m */
  totalGainM: number;
  /** distance of the climbs, km */
  climbKm: number;
  /** all reps up plus the jogs down; the jog after the last rep is included */
  totalSeconds: number;
}

/** null for non-finite input or anything outside HILL_REPEATS_RANGE (reps must be a whole number). */
export function hillRepeats(input: HillRepeatsInput): HillRepeatsResult | null {
  const { gradePercent, repeatMeters, reps, flatPaceSPerKm, jogPaceSPerKm } = input;
  const R = HILL_REPEATS_RANGE;
  const inRange = (v: number, r: { min: number; max: number }) => Number.isFinite(v) && v >= r.min && v <= r.max;
  if (!inRange(gradePercent, R.gradePercent) || !inRange(repeatMeters, R.repeatM)) return null;
  if (!Number.isInteger(reps) || !inRange(reps, R.reps)) return null;
  if (!inRange(flatPaceSPerKm, R.flatPaceSPerKm) || !inRange(jogPaceSPerKm, R.jogPaceSPerKm)) return null;
  const slope = slopePace(flatPaceSPerKm, gradePercent);
  if (!slope) return null;
  const repSeconds = (repeatMeters / 1000) * slope.paceSecPerKm;
  const jogSeconds = (repeatMeters / 1000) * jogPaceSPerKm;
  const g = gradePercent / 100;
  const gainPerRep = (repeatMeters * g) / Math.sqrt(1 + g * g);
  return {
    repPaceSPerKm: slope.paceSecPerKm,
    repSeconds,
    jogSeconds,
    gainPerRepM: Math.round(gainPerRep),
    totalGainM: Math.round(gainPerRep * reps),
    climbKm: (repeatMeters * reps) / 1000,
    totalSeconds: reps * (repSeconds + jogSeconds),
  };
}
