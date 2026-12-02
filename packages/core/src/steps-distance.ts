// Kroki ↔ kilometry: dystans = liczba kroków × długość kroku. Czysta arytmetyka; długość kroku podaje
// użytkownik (np. z kalkulatora kadencji). Zasięgi chronią przed literówkami.

export const STEPS_RANGE = {
  steps: { min: 1, max: 1_000_000 },
  /** długość kroku [m]; spacer ok. 0,6–0,8, bieg ok. 0,9–1,5 */
  stepM: { min: 0.3, max: 3 },
  km: { min: 0.01, max: 1000 },
} as const;

const inRange = (v: number, r: { min: number; max: number }) => Number.isFinite(v) && v >= r.min && v <= r.max;

/** Dystans [km] z liczby kroków i długości kroku [m]; null poza zakresem. */
export function stepsToKm(steps: number, stepM: number): number | null {
  if (!inRange(steps, STEPS_RANGE.steps) || !inRange(stepM, STEPS_RANGE.stepM)) return null;
  return (steps * stepM) / 1000;
}

/** Liczba kroków (zaokrąglona do całości) na dystans [km] przy długości kroku [m]; null poza zakresem. */
export function kmToSteps(km: number, stepM: number): number | null {
  if (!inRange(km, STEPS_RANGE.km) || !inRange(stepM, STEPS_RANGE.stepM)) return null;
  return Math.round((km * 1000) / stepM);
}

/** Dystanse w tabeli „ile kroków”: 5 km, 10 km, półmaraton, maraton [km]. */
export const STEPS_TABLE_DISTANCES = [
  { id: "5k", km: 5 },
  { id: "10k", km: 10 },
  { id: "hm", km: 21.0975 },
  { id: "marathon", km: 42.195 },
] as const;

/** Długości kroku w tabeli [m]: 0,8–1,5 co 0,1. */
export const STEPS_TABLE_STEP_M = [0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5] as const;

export interface StepsPerDistanceRow {
  stepM: number;
  /** Liczba kroków na kolejne dystanse z `STEPS_TABLE_DISTANCES` (ta sama kolejność). */
  steps: number[];
}

/** Tabela: wiersz = długość kroku, kolumna = dystans. Czysta arytmetyka z `kmToSteps`. */
export function stepsPerDistanceTable(): StepsPerDistanceRow[] {
  return STEPS_TABLE_STEP_M.map((stepM) => ({
    stepM,
    steps: STEPS_TABLE_DISTANCES.map((d) => kmToSteps(d.km, stepM) ?? 0),
  }));
}
