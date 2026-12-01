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
