// Karta startu: jeden model składający plan tempa, fueling i plan dnia w tabelę „co 5 km” do wydruku.
// Nie wprowadza nowego wzoru — tylko układa wyniki pacingPlan, fuelPlan i raceDayPlan.
// Czasy w sekundach, tempa w s/km; formatowanie tylko przez time.ts (nigdy „4:60”).

import { type FuelPlan, type FuelProduct, defaultAidStations, fuelPlan } from "./fueling";
import { raceDayPlan, type RaceDayItem } from "./race-day";
import { pacingPlan, type PacingPlan } from "./race-plan";
import type { CourseSegment } from "./course";

/** Odstęp między punktami kontrolnymi na karcie (km). */
export const START_CARD_STEP_KM = 5;

/** Zastrzeżenie do pokazania pod kartą: odżywianie to logistyka, nie zalecenie. */
export const START_CARD_DISCLAIMER =
  "Orientacyjnie — plan odżywiania to logistyka startu, nie porada dietetyczna. Wszystko sprawdź na treningu przed startem.";

export interface StartCardIntake {
  km: number;
  productId: string;
  carbsG: number;
  /** przy punkcie odżywczym (km punktu) */
  aidStationKm: number | null;
}

export interface StartCardRow {
  /** punkt kontrolny: 5, 10, … i meta */
  km: number;
  /** czas łączny na punkcie */
  cumulativeS: number;
  /** długość odcinka od poprzedniego punktu (km) */
  segmentKm: number;
  /** tempo średnie na odcinku */
  paceSecPerKm: number;
  /** żele i napoje na odcinku (km poprzedniego punktu, km tego punktu] */
  intakes: StartCardIntake[];
  /** na odcinku jest punkt odżywczy organizatora */
  aidStation: boolean;
  isFinish: boolean;
}

export interface StartCardInput {
  distanceKm: number;
  targetS: number;
  hrmax?: number | null;
  segments?: readonly CourseSegment[] | null;
  products: readonly FuelProduct[];
  fuel?: {
    productIds: readonly string[];
    carbsPerHourG?: number;
    caffeine?: boolean;
    aidStationsKm?: readonly number[];
  } | null;
  weightKg?: number | null;
  /** godzina startu "HH:MM" — bez niej brak harmonogramu dnia */
  startTime?: string | null;
}

export interface StartCard {
  distanceKm: number;
  targetS: number;
  paceSecPerKm: number;
  firstKmLimit: number;
  rows: StartCardRow[];
  pacing: PacingPlan;
  fuel: FuelPlan | null;
  day: RaceDayItem[] | null;
  disclaimer: string;
}

/** Karta startu; null dla niepoprawnego dystansu lub czasu docelowego. */
export function startCard(input: StartCardInput): StartCard | null {
  const { distanceKm, targetS } = input;
  const segments = input.segments ?? undefined;
  const pacing = pacingPlan({
    distanceKm,
    targetS,
    ...(input.hrmax ? { hrmax: input.hrmax } : {}),
    ...(segments ? { segments } : {}),
  });
  if (!pacing) return null;

  const aidStationsKm = input.fuel?.aidStationsKm ? [...input.fuel.aidStationsKm] : defaultAidStations(distanceKm);
  const chosen = (input.fuel?.productIds ?? [])
    .map((id) => input.products.find((p) => p.id === id))
    .filter((p): p is FuelProduct => p !== undefined);
  const weight = input.weightKg && input.weightKg > 0 ? input.weightKg : undefined;
  const fuel = input.fuel
    ? fuelPlan({
        expectedS: targetS,
        distanceKm,
        products: chosen,
        ...(weight ? { weightKg: weight } : {}),
        ...(input.fuel.carbsPerHourG !== undefined ? { carbsPerHourG: input.fuel.carbsPerHourG } : {}),
        caffeine: input.fuel.caffeine ?? false,
        pacing: pacing.rows,
        aidStationsKm,
      })
    : null;

  const checkpoints: number[] = [];
  for (let km = START_CARD_STEP_KM; km < distanceKm - 0.05; km += START_CARD_STEP_KM) checkpoints.push(km);
  checkpoints.push(distanceKm);

  const cumulativeAt = (km: number): number => {
    if (km >= distanceKm) return targetS;
    const row = pacing.rows.find((r) => Math.abs(r.marker - km) < 1e-6);
    if (row) return row.cumulativeS;
    // niepełne km (nie powinno się zdarzyć dla punktów co 5 km): interpolacja w odcinku
    let prevKm = 0;
    let prevS = 0;
    for (const r of pacing.rows) {
      if (km <= r.marker) return prevS + ((km - prevKm) / (r.marker - prevKm)) * (r.cumulativeS - prevS);
      prevKm = r.marker;
      prevS = r.cumulativeS;
    }
    return targetS;
  };

  let prevKm = 0;
  let prevS = 0;
  const rows: StartCardRow[] = checkpoints.map((km, i) => {
    const cumulativeS = cumulativeAt(km);
    const segmentKm = km - prevKm;
    const isFinish = i === checkpoints.length - 1;
    const row: StartCardRow = {
      km,
      cumulativeS,
      segmentKm,
      paceSecPerKm: (cumulativeS - prevS) / segmentKm,
      intakes: (fuel?.intakes ?? [])
        .filter((it) => it.km > prevKm && (isFinish ? it.km <= km + 1e-6 : it.km <= km))
        .map((it) => ({ km: it.km, productId: it.productId, carbsG: it.carbsG, aidStationKm: it.aidStationKm })),
      aidStation: aidStationsKm.some((a) => a > prevKm && a <= km),
      isFinish,
    };
    prevKm = km;
    prevS = cumulativeS;
    return row;
  });

  const day = input.startTime
    ? raceDayPlan({
        startTime: input.startTime,
        distanceKm,
        expectedS: targetS,
        ...(weight ? { weightKg: weight } : {}),
      })
    : null;

  return {
    distanceKm,
    targetS,
    paceSecPerKm: pacing.paceSecPerKm,
    firstKmLimit: pacing.firstKmLimit,
    rows,
    pacing,
    fuel,
    day,
    disclaimer: START_CARD_DISCLAIMER,
  };
}
