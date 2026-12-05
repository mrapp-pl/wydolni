// Timed race (e.g. 6/12/24 h): how far one gets in a given time.
// Moving time = duration minus the share spent stopped. Kilometre i (from 0) is run at start pace + fade * i / 5
// (same model as `paceFade`); a last partial kilometre is run at the pace of its own start, scaled by its length.

export const TIMED_RACE_RANGE = {
  durationS: { min: 600, max: 48 * 3600 },
  paceSPerKm: { min: 120, max: 1200 },
  fadeSPerKmPer5Km: { min: 0, max: 30 },
  stoppedPercent: { min: 0, max: 50 },
} as const;

export interface TimedRaceCheckpoint {
  /** share of the total time: 0.25, 0.5, 0.75, 1 */
  fraction: number;
  /** distance covered by then [km], rounded to 0.01 */
  distanceKm: number;
}

export interface TimedRaceResult {
  /** distance covered [km], rounded to 0.01 */
  distanceKm: number;
  /** moving time [s], rounded to 1 s */
  movingSeconds: number;
  /** average pace over the moving time [s/km], rounded to 1 s */
  averagePaceSPerKm: number;
  /** pace of the last started kilometre [s/km], rounded to 1 s */
  lastKmPaceSPerKm: number;
  /** distance if the start pace were held all the way without fade [km], rounded to 0.01 */
  distanceWithoutFadeKm: number;
  checkpoints: TimedRaceCheckpoint[];
}

const CHECKPOINTS = [0.25, 0.5, 0.75, 1] as const;

const round2 = (v: number): number => Math.round(v * 100) / 100;

/** Distance [km] covered in `movingSeconds` of running with the fading pace. */
function distanceInMovingTime(movingSeconds: number, startPace: number, step: number): { km: number; lastPace: number } {
  let remaining = movingSeconds;
  let km = 0;
  let pace = startPace;
  while (remaining > 0) {
    pace = startPace + step * Math.floor(km);
    if (remaining >= pace) {
      remaining -= pace;
      km += 1;
    } else {
      km += remaining / pace;
      remaining = 0;
    }
  }
  return { km, lastPace: startPace + step * Math.max(0, Math.ceil(km) - 1) };
}

/** null for an input outside the range or non-finite. */
export function timedRaceDistance(durationSeconds: number, startPaceSPerKm: number, fadeSPerKmPer5Km: number, stoppedPercent: number): TimedRaceResult | null {
  const r = TIMED_RACE_RANGE;
  const inRange = (v: number, b: { min: number; max: number }) => Number.isFinite(v) && v >= b.min && v <= b.max;
  if (!inRange(durationSeconds, r.durationS) || !inRange(startPaceSPerKm, r.paceSPerKm) || !inRange(fadeSPerKmPer5Km, r.fadeSPerKmPer5Km) || !inRange(stoppedPercent, r.stoppedPercent)) return null;

  const step = fadeSPerKmPer5Km / 5;
  const moving = durationSeconds * (1 - stoppedPercent / 100);
  const full = distanceInMovingTime(moving, startPaceSPerKm, step);
  return {
    distanceKm: round2(full.km),
    movingSeconds: Math.round(moving),
    averagePaceSPerKm: Math.round(moving / full.km),
    lastKmPaceSPerKm: Math.round(full.lastPace),
    distanceWithoutFadeKm: round2(moving / startPaceSPerKm),
    checkpoints: CHECKPOINTS.map((fraction) => ({ fraction, distanceKm: round2(distanceInMovingTime(moving * fraction, startPaceSPerKm, step).km) })),
  };
}
