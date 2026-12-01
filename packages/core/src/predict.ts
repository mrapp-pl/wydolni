// Prognozy wyniku: Riegel, wzór Danielsa–Gilberta, korekta trasy za przewyższenie
// i kalibracja prognoz względem rzeczywistych wyników. Czasy w sekundach.

import { fitnessIndex, timeForFitnessIndex } from "./paces";

/** Riegel: T2 = T1 × (D2/D1)^k, k domyślnie 1,06. */
export function riegel(timeSeconds: number, fromKm: number, toKm: number, exponent = 1.06): number | null {
  if (!(timeSeconds > 0) || !(fromKm > 0) || !(toKm > 0)) return null;
  return timeSeconds * Math.pow(toKm / fromKm, exponent);
}

/** Prognoza ze wzoru Danielsa–Gilberta (ten sam indeks formy na innym dystansie). */
export function predictFromFormula(timeSeconds: number, fromKm: number, toKm: number): number | null {
  const index = fitnessIndex(fromKm, timeSeconds);
  return index === null ? null : timeForFitnessIndex(index, toKm);
}

/** Przedział czasu: fast < slow. */
export interface TimeRange {
  fast: number;
  slow: number;
}

export interface RacePrediction {
  riegel: number;
  formula: number;
  /** przedział rozpięty na obu metodach */
  range: TimeRange;
}

export function predictRace(timeSeconds: number, fromKm: number, toKm: number): RacePrediction | null {
  const r = riegel(timeSeconds, fromKm, toKm);
  const f = predictFromFormula(timeSeconds, fromKm, toKm);
  if (r === null || f === null) return null;
  return { riegel: r, formula: f, range: { fast: Math.min(r, f), slow: Math.max(r, f) } };
}

export interface CourseProfile {
  elevationGainM: number;
  /** domyślnie = przewyższenie (pętla) */
  elevationLossM?: number;
  /** tempo docelowe na płaskim, s/km */
  paceSecPerKm: number;
}

/**
 * Ile metrów płaskiego „kosztuje” 1 m podbiegu i ile oddaje 1 m zbiegu.
 * Wg kosztu energetycznego biegu (Minetti 2002) przy nachyleniu ~2% podbieg kosztuje ~6 m płaskiego,
 * a zbieg teoretycznie oddaje ~5 m; w praktyce na zbiegach odzyskuje się mniej, stąd 4,5 m.
 * Wartości szacunkowe — kalibruj je wynikami (calibratePredictions).
 */
export const COURSE_COST_DEFAULTS = { upFlatEquivalentM: 6, downFlatEquivalentM: 4.5 } as const;

/** Korekta czasu za przewyższenie w sekundach (dodatnia = trasa wolniejsza od płaskiej). */
export function courseCorrection(
  profile: CourseProfile,
  costs: { upFlatEquivalentM: number; downFlatEquivalentM: number } = COURSE_COST_DEFAULTS,
): number {
  const gain = Math.max(0, profile.elevationGainM);
  const loss = Math.max(0, profile.elevationLossM ?? gain);
  if (!(profile.paceSecPerKm > 0)) return 0;
  const extraFlatM = gain * costs.upFlatEquivalentM - loss * costs.downFlatEquivalentM;
  return (extraFlatM / 1000) * profile.paceSecPerKm;
}

export interface CalibrationEntry {
  predicted: TimeRange;
  actualSeconds: number;
}

export interface Calibration {
  count: number;
  /** mediana (wynik / środek prognozy); > 1 = wyniki wolniejsze od prognoz */
  factor: number;
  within: number;
  slower: number;
  faster: number;
}

/** Porównanie prognoz z wynikami: czy wyniki systematycznie lądują poza przedziałem. */
export function calibratePredictions(entries: CalibrationEntry[]): Calibration | null {
  const valid = entries.filter((e) => e.actualSeconds > 0 && e.predicted.fast > 0 && e.predicted.slow >= e.predicted.fast);
  if (valid.length === 0) return null;
  const ratios = valid
    .map((e) => e.actualSeconds / ((e.predicted.fast + e.predicted.slow) / 2))
    .sort((a, b) => a - b);
  const mid = Math.floor(ratios.length / 2);
  const factor = ratios.length % 2 === 1 ? ratios[mid]! : (ratios[mid - 1]! + ratios[mid]!) / 2;
  return {
    count: valid.length,
    factor,
    within: valid.filter((e) => e.actualSeconds >= e.predicted.fast && e.actualSeconds <= e.predicted.slow).length,
    slower: valid.filter((e) => e.actualSeconds > e.predicted.slow).length,
    faster: valid.filter((e) => e.actualSeconds < e.predicted.fast).length,
  };
}

/** Przesuwa przedział prognozy o współczynnik kalibracji. */
export function applyCalibration(range: TimeRange, factor: number): TimeRange {
  return { fast: range.fast * factor, slow: range.slow * factor };
}

export interface MidRaceInput {
  distanceKm: number;
  /** cel na mecie, s */
  goalS: number;
  /** punkt pomiaru, km (0 … distanceKm) */
  atKm: number;
  /** czas netto w punkcie pomiaru, s */
  elapsedS: number;
}

export interface MidRaceResult {
  remainingKm: number;
  /** czas, jaki plan równego tempa przewiduje w tym punkcie, s */
  plannedElapsedS: number;
  /** dodatnia = za planem, ujemna = przed planem, s */
  deltaS: number;
  /** tempo dotychczasowe, s/km (null na starcie) */
  currentPaceSPerKm: number | null;
  /** tempo potrzebne do mety w celu, s/km; null gdy meta albo cel już nieosiągalny */
  requiredPaceSPerKm: number | null;
  /** A: utrzymanie dotychczasowego tempa — czas na mecie, s */
  holdPaceFinishS: number;
  /** B: Riegel z dotychczasowego odcinka (uwzględnia zmęczenie) — czas na mecie, s; proponowany „cel B” */
  fatigueFinishS: number;
  /** C: cel z planu — czas na mecie, s (= goalS) */
  goalFinishS: number;
  /** cel nieosiągalny: czas już ≥ celu przed metą */
  goalMissed: boolean;
  /** gonienie wymaga tempa o ponad 3% szybszego niż dotychczasowe — ryzyko „wypalenia” */
  chaseRisk: boolean;
}

/** Gdzie jestem względem planu: różnica, tempo do mety i trzy scenariusze (A/B/C). Wynik orientacyjny. */
export function midRaceAdjust(input: MidRaceInput): MidRaceResult | null {
  const { distanceKm, goalS, atKm, elapsedS } = input;
  if (![distanceKm, goalS, atKm, elapsedS].every(Number.isFinite)) return null;
  if (!(distanceKm > 0) || !(goalS > 0) || atKm < 0 || atKm > distanceKm || elapsedS < 0) return null;
  if (atKm === 0 && elapsedS > 0) return null;
  if (atKm > 0 && elapsedS === 0) return null;

  const remainingKm = distanceKm - atKm;
  const plannedElapsedS = Math.round((goalS * atKm) / distanceKm);
  const currentPaceSPerKm = atKm > 0 ? elapsedS / atKm : null;
  const goalMissed = remainingKm > 0 && elapsedS >= goalS;
  const requiredPaceSPerKm = remainingKm > 0 && !goalMissed ? (goalS - elapsedS) / remainingKm : null;

  const holdPace = currentPaceSPerKm ?? goalS / distanceKm;
  const holdPaceFinishS = Math.round(elapsedS + remainingKm * holdPace);
  const fatigue = atKm > 0 ? riegel(elapsedS, atKm, distanceKm) : null;
  const fatigueFinishS = Math.round(Math.max(fatigue ?? goalS, holdPaceFinishS));

  const chaseRisk =
    requiredPaceSPerKm !== null && currentPaceSPerKm !== null && requiredPaceSPerKm < currentPaceSPerKm * 0.97;

  return {
    remainingKm,
    plannedElapsedS,
    deltaS: Math.round(elapsedS - plannedElapsedS),
    currentPaceSPerKm,
    requiredPaceSPerKm,
    holdPaceFinishS,
    fatigueFinishS,
    goalFinishS: Math.round(goalS),
    goalMissed,
    chaseRisk,
  };
}
