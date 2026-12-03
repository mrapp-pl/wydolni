// Multisport pace converter: swim pace per 100 m, bike speed in km/h and run pace per km, plus leg times
// for the standard triathlon distances. Pure arithmetic (distance = time x speed); no physiology, no advice.
// Reuses `speedKmh` / `paceFromSpeedKmh` from calculators.ts; rounding of times happens only here (whole seconds).

import { paceFromSpeedKmh, speedKmh } from "./calculators";

export const MULTISPORT_RANGE = {
  swimSPer100m: { min: 40, max: 400 },
  bikeKmh: { min: 5, max: 70 },
  runSPerKm: { min: 120, max: 1800 },
} as const;

export interface TriathlonPreset {
  id: "superSprint" | "sprint" | "olympic" | "half" | "full";
  swimM: number;
  bikeKm: number;
  runKm: number;
}

export const TRIATHLON_PRESETS: readonly TriathlonPreset[] = [
  { id: "superSprint", swimM: 400, bikeKm: 10, runKm: 2.5 },
  { id: "sprint", swimM: 750, bikeKm: 20, runKm: 5 },
  { id: "olympic", swimM: 1500, bikeKm: 40, runKm: 10 },
  { id: "half", swimM: 1900, bikeKm: 90, runKm: 21.1 },
  { id: "full", swimM: 3800, bikeKm: 180, runKm: 42.2 },
];

const inRange = (v: number, r: { min: number; max: number }) => Number.isFinite(v) && v >= r.min && v <= r.max;

/** Swim pace [s/100 m] -> speed [km/h]; null for non-positive or non-finite input. */
export function swimSpeedKmh(sPer100m: number): number | null {
  return Number.isFinite(sPer100m) && sPer100m > 0 ? 360 / sPer100m : null;
}

/** Speed [km/h] -> swim pace [s/100 m] (inverse of `swimSpeedKmh`). */
export function swimPacePer100m(kmh: number): number | null {
  return Number.isFinite(kmh) && kmh > 0 ? 360 / kmh : null;
}

/** Swim pace [s/100 m] -> run-style pace [s/km] (the same speed expressed per kilometre). */
export function swimToKmPace(sPer100m: number): number | null {
  const kmh = swimSpeedKmh(sPer100m);
  return kmh === null ? null : paceFromSpeedKmh(kmh);
}

/** Run-style pace [s/km] -> swim pace [s/100 m]. */
export function kmToSwimPace(sPerKm: number): number | null {
  const kmh = speedKmh(sPerKm);
  return kmh === null ? null : swimPacePer100m(kmh);
}

export interface MultisportInput {
  swimSPer100m: number;
  bikeKmh: number;
  runSPerKm: number;
}

export interface MultisportTimes {
  swimS: number;
  bikeS: number;
  runS: number;
  /** sum of the rounded legs (transitions not included) */
  totalS: number;
}

/** Leg times [s, whole seconds] for a preset; null outside the ranges or for an unknown preset. */
export function multisportTimes(input: MultisportInput, presetId: TriathlonPreset["id"]): MultisportTimes | null {
  const p = TRIATHLON_PRESETS.find((x) => x.id === presetId);
  if (
    !p ||
    !inRange(input.swimSPer100m, MULTISPORT_RANGE.swimSPer100m) ||
    !inRange(input.bikeKmh, MULTISPORT_RANGE.bikeKmh) ||
    !inRange(input.runSPerKm, MULTISPORT_RANGE.runSPerKm)
  )
    return null;
  const swimS = Math.round((p.swimM / 100) * input.swimSPer100m);
  const bikeS = Math.round((p.bikeKm / input.bikeKmh) * 3600);
  const runS = Math.round(p.runKm * input.runSPerKm);
  return { swimS, bikeS, runS, totalS: swimS + bikeS + runS };
}
