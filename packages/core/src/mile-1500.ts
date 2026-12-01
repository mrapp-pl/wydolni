// Mile and 1500 m: the same average pace over a different distance (1500 m is 0.9321 of a mile).
// Plain proportion, not a performance prediction.
import { KM_PER_MILE } from "./calculators";

export const MILE_1500_RANGE = {
  mileSeconds: { min: 180, max: 1800 },
  secondsFor1500: { min: 170, max: 1680 },
} as const;

/** 1500 m as a share of a mile (1.5 km / 1.609344 km). */
export const FIFTEEN_HUNDRED_PER_MILE = 1.5 / KM_PER_MILE;

export type MileDirection = "mileTo1500" | "to1500FromMile";

export interface Mile1500Result {
  mileSeconds: number;
  seconds1500: number;
  /** shared average pace [s/km] */
  paceSecPerKm: number;
  /** mile time minus 1500 m time [s] */
  differenceSeconds: number;
}

function build(mileSeconds: number): Mile1500Result {
  const seconds1500 = mileSeconds * FIFTEEN_HUNDRED_PER_MILE;
  return {
    mileSeconds,
    seconds1500,
    paceSecPerKm: mileSeconds / KM_PER_MILE,
    differenceSeconds: mileSeconds - seconds1500,
  };
}

/** Mile time → 1500 m time at the same pace. null outside MILE_1500_RANGE or not finite. */
export function mileTo1500(mileSeconds: number): Mile1500Result | null {
  const r = MILE_1500_RANGE.mileSeconds;
  if (!Number.isFinite(mileSeconds) || mileSeconds < r.min || mileSeconds > r.max) return null;
  return build(mileSeconds);
}

/** 1500 m time → mile time at the same pace. null outside MILE_1500_RANGE or not finite. */
export function from1500ToMile(seconds1500: number): Mile1500Result | null {
  const r = MILE_1500_RANGE.secondsFor1500;
  if (!Number.isFinite(seconds1500) || seconds1500 < r.min || seconds1500 > r.max) return null;
  return build(seconds1500 / FIFTEEN_HUNDRED_PER_MILE);
}
