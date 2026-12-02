// Yasso 800s: a runners' rule of thumb. The average time of ten 800 m reps, read as minutes:seconds,
// is said to match the marathon time read as hours:minutes (3:40 per 800 m -> 3:40:00 marathon).
// A rough folk estimate, not a measured model; the 800 m reps are run with a 400 m jog of about the same time between them.

import { DISTANCE_KM } from "./paces";

export const YASSO_RANGE = {
  repSeconds: { min: 150, max: 360 },
} as const;

export interface YassoResult {
  /** estimated marathon time [s] */
  marathonSeconds: number;
  /** marathon pace implied by it [s/km], rounded to 1 s */
  marathonPaceSPerKm: number;
  /** pace of the 800 m reps [s/km], rounded to 1 s */
  repPaceSPerKm: number;
  /** usual recovery: a 400 m jog in about the rep time [s] */
  recoverySeconds: number;
}

/** Average 800 m rep time [s] (2:30-6:00) -> marathon estimate; null outside the range or non-finite. */
export function yasso800(repSeconds: number): YassoResult | null {
  const r = YASSO_RANGE.repSeconds;
  if (!Number.isFinite(repSeconds) || repSeconds < r.min || repSeconds > r.max) return null;
  const rep = Math.round(repSeconds);
  const marathonSeconds = rep * 60;
  return {
    marathonSeconds,
    marathonPaceSPerKm: Math.round(marathonSeconds / DISTANCE_KM.marathon),
    repPaceSPerKm: Math.round(rep / 0.8),
    recoverySeconds: rep,
  };
}
