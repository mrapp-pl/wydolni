// Sesja interwałowa „powtórzenia × odcinek”: łączny dystans szybkich odcinków, czas pracy, czas przerw
// (po ostatnim odcinku nie ma przerwy) i czas całej serii. Czysta arytmetyka, bez zaleceń treningowych.

import { intervalSetKm } from "./calculators";

export const INTERVAL_SESSION_RANGE = {
  reps: { min: 1, max: 100 },
  segmentM: { min: 50, max: 5000 },
  paceSPerKm: { min: 120, max: 1200 },
  restS: { min: 0, max: 1800 },
} as const;

export interface IntervalSessionInput {
  reps: number;
  segmentM: number;
  /** tempo szybkich odcinków [s/km] */
  paceSPerKm: number;
  /** przerwa między odcinkami [s] */
  restSeconds: number;
}

export interface IntervalSessionResult {
  /** dystans szybkich odcinków [km] */
  workKm: number;
  /** czas jednego odcinka [s] */
  segmentSeconds: number;
  workSeconds: number;
  /** suma przerw: (powtórzenia − 1) × przerwa [s] */
  restSeconds: number;
  totalSeconds: number;
  /** stosunek czasu pracy do przerw; null bez przerw */
  workToRest: number | null;
}

/** null poza zakresem (powtórzenia całkowite 1–100, odcinek 50–5000 m, tempo 2:00–20:00/km, przerwa 0–1800 s). */
export function intervalSession(input: IntervalSessionInput): IntervalSessionResult | null {
  const { reps, segmentM, paceSPerKm, restSeconds } = input;
  const r = INTERVAL_SESSION_RANGE;
  if (!Number.isInteger(reps) || reps < r.reps.min || reps > r.reps.max) return null;
  if (!Number.isFinite(segmentM) || segmentM < r.segmentM.min || segmentM > r.segmentM.max) return null;
  if (!Number.isFinite(paceSPerKm) || paceSPerKm < r.paceSPerKm.min || paceSPerKm > r.paceSPerKm.max) return null;
  if (!Number.isFinite(restSeconds) || restSeconds < r.restS.min || restSeconds > r.restS.max) return null;
  const workKm = intervalSetKm(reps, segmentM)!;
  const workSeconds = workKm * paceSPerKm;
  const rest = (reps - 1) * restSeconds;
  return {
    workKm,
    segmentSeconds: workSeconds / reps,
    workSeconds,
    restSeconds: rest,
    totalSeconds: workSeconds + rest,
    workToRest: rest > 0 ? workSeconds / rest : null,
  };
}
