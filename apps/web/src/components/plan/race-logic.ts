import { daysBetween } from "@wydolni/core/calendar";
import { calibratePredictions } from "@wydolni/core/predict";
import { racePredictionFor } from "@wydolni/core/race-hub";
import { basisFromSource, type RaceBasis, type RacePredictionResult } from "@wydolni/core/race-plan";
import type { ZonesRow } from "@wydolni/data/profile";
import { readPaceZones } from "@wydolni/data/profile";
import { raceKm, readPacing, type RaceRow } from "@wydolni/data/races";

/** Wynik bazowy do prognoz: z profilu albo (gdy jest tylko T10K) równoważny wynik na 10 km. */
export function athleteBasis(zonesRow: ZonesRow | null): RaceBasis | null {
  const pace = readPaceZones(zonesRow?.pace_zones);
  if (pace.basis) return basisFromSource(pace.basis);
  return pace.t10k ? { distanceKm: 10, timeS: pace.t10k * 10 } : null;
}

export type History = { predicted: { fast: number; slow: number }; actualSeconds: number }[];

/** Prognoza na start z bieżącego profilu i kalibracji — z profilem trasy jak w „Mój start”. */
export function predictionFor(race: RaceRow, basis: RaceBasis | null, history: History): RacePredictionResult | null {
  const pacing = readPacing(race.pacing_plan);
  return racePredictionFor({
    basis,
    distanceKm: raceKm(race),
    history,
    ...(pacing.elevationGainM ? { elevationGainM: pacing.elevationGainM } : {}),
    coursePoints: pacing.course?.points ?? null,
  });
}

export function calibrationOf(history: History) {
  return calibratePredictions(history);
}

export const daysTo = (today: string, date: string) => daysBetween(today, date);

/** Dystans startu jako wybór w formularzu. */
export type DistanceChoice = "k5" | "k10" | "hm" | "marathon" | "other";

export const DISTANCE_CHOICES: Record<Exclude<DistanceChoice, "other">, number> = {
  k5: 5,
  k10: 10,
  hm: 21.0975,
  marathon: 42.195,
};

export function distanceChoice(km: number | null): DistanceChoice {
  if (km === null) return "k10";
  for (const [k, v] of Object.entries(DISTANCE_CHOICES)) if (Math.abs(v - km) < 0.01) return k as DistanceChoice;
  return "other";
}
