// Tempa treningowe. Wszystkie tempa w s/km (liczby, bez zaokrąglania);
// do wyświetlenia tylko przez formatPace z time.ts.
//
// Dwa niezależne źródła:
// 1. Metoda współczynników: T10K (tempo na 10 km) × współczynnik strefy.
// 2. Wzór Danielsa–Gilberta (1979): VO₂ z prędkości i % VO₂max utrzymywany przez dany czas.
//    Liczymy wzorem, nie z tabeli. Wynik nazywamy „indeksem formy” (fitnessIndex).

import { paceFrom } from "./time";

export const DISTANCE_KM = {
  "5k": 5,
  "10k": 10,
  hm: 21.0975,
  marathon: 42.195,
} as const;

/** Wynik, z którego wyznaczamy T10K. */
export type T10kSource =
  | { kind: "10k"; timeSeconds: number }
  | { kind: "5k"; timeSeconds: number }
  | { kind: "hm"; timeSeconds: number }
  /** bieg 30 min na maksa; początkujący +3% */
  | { kind: "test30"; distanceKm: number; beginner?: boolean };

/** T10K (s/km) z wyniku: 10K; 5K × 1,04; HM ÷ 1,045; test 30 min ≈ T10K. */
export function t10kFromResult(source: T10kSource): number | null {
  switch (source.kind) {
    case "10k":
      return paceFrom(source.timeSeconds, DISTANCE_KM["10k"]);
    case "5k": {
      const pace = paceFrom(source.timeSeconds, DISTANCE_KM["5k"]);
      return pace === null ? null : pace * 1.04;
    }
    case "hm": {
      const pace = paceFrom(source.timeSeconds, DISTANCE_KM.hm);
      return pace === null ? null : pace / 1.045;
    }
    case "test30": {
      const pace = paceFrom(30 * 60, source.distanceKm);
      if (pace === null) return null;
      return source.beginner ? pace * 1.03 : pace;
    }
  }
}

/** Skróty intensywności używane w katalogu jednostek i strefach. */
export type PaceZone = "E" | "L" | "Z2" | "Q" | "THM" | "T10K" | "T5K" | "I" | "R";

export const PACE_ZONES: readonly PaceZone[] = ["E", "L", "Z2", "Q", "THM", "T10K", "T5K", "I", "R"];

/** Przedział; null = brak ograniczenia z tej strony. */
export interface Bounds {
  min: number | null;
  max: number | null;
}

export interface PaceCoefficient {
  /** mnożnik T10K dla szybszego końca przedziału */
  fast: number;
  /** mnożnik T10K dla wolniejszego końca przedziału */
  slow: number;
  /** % HRmax; null = nieistotne (np. R) */
  hrmaxPct: Bounds | null;
  rpe: { min: number; max: number };
  label: string;
}

export const PACE_COEFFICIENTS: Record<PaceZone, PaceCoefficient> = {
  E: { fast: 1.3, slow: 1.5, hrmaxPct: { min: null, max: 75 }, rpe: { min: 3, max: 4 }, label: "Easy" },
  L: { fast: 1.28, slow: 1.4, hrmaxPct: { min: 72, max: 80 }, rpe: { min: 4, max: 5 }, label: "Długi" },
  Z2: { fast: 1.18, slow: 1.27, hrmaxPct: { min: 78, max: 85 }, rpe: { min: 6, max: 7 }, label: "Drugi zakres" },
  Q: { fast: 1.05, slow: 1.08, hrmaxPct: { min: 86, max: 91 }, rpe: { min: 8, max: 8 }, label: "Próg" },
  THM: { fast: 1.045, slow: 1.045, hrmaxPct: { min: 88, max: 92 }, rpe: { min: 8, max: 9 }, label: "Tempo półmaratonu" },
  T10K: { fast: 1, slow: 1, hrmaxPct: { min: 90, max: 95 }, rpe: { min: 9, max: 9 }, label: "Tempo 10 km" },
  T5K: { fast: 0.96, slow: 0.96, hrmaxPct: { min: 93, max: 97 }, rpe: { min: 9, max: 10 }, label: "Tempo 5 km" },
  I: { fast: 0.94, slow: 0.96, hrmaxPct: { min: 91, max: 96 }, rpe: { min: 9, max: 10 }, label: "VO₂max" },
  R: { fast: 0.9, slow: 0.93, hrmaxPct: null, rpe: { min: 7, max: 8 }, label: "Rytm" },
};

/** Przedział tempa w s/km: fast < slow. */
export interface PaceRange {
  fast: number;
  slow: number;
}

/** Tempo strefy z T10K. */
export function zonePace(t10k: number, zone: PaceZone): PaceRange {
  const c = PACE_COEFFICIENTS[zone];
  return { fast: t10k * c.fast, slow: t10k * c.slow };
}

/** Wszystkie tempa treningowe z T10K. */
export function trainingPaces(t10k: number): Record<PaceZone, PaceRange> {
  const result = {} as Record<PaceZone, PaceRange>;
  for (const zone of PACE_ZONES) result[zone] = zonePace(t10k, zone);
  return result;
}

// --- Daniels–Gilbert ---------------------------------------------------------

/** Koszt tlenowy biegu (ml/kg/min) przy prędkości w m/min. */
export function vo2AtSpeed(metersPerMinute: number): number {
  const v = metersPerMinute;
  return -4.6 + 0.182258 * v + 0.000104 * v * v;
}

/** Prędkość (m/min) dla danego kosztu tlenowego — odwrotność vo2AtSpeed. */
export function speedAtVo2(vo2: number): number {
  const a = 0.000104;
  const b = 0.182258;
  const c = -4.6 - vo2;
  return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
}

/** Ułamek VO₂max możliwy do utrzymania przez dany czas (min). */
export function sustainableVo2Fraction(minutes: number): number {
  return 0.8 + 0.1894393 * Math.exp(-0.012778 * minutes) + 0.2989558 * Math.exp(-0.1932605 * minutes);
}

/** Indeks formy (szacowany VO₂max wg Danielsa–Gilberta) z wyniku. */
export function fitnessIndex(distanceKm: number, timeSeconds: number): number | null {
  if (!(distanceKm > 0) || !(timeSeconds > 0) || !Number.isFinite(distanceKm) || !Number.isFinite(timeSeconds)) return null;
  const minutes = timeSeconds / 60;
  return vo2AtSpeed((distanceKm * 1000) / minutes) / sustainableVo2Fraction(minutes);
}

/** Czas (s) na dystansie odpowiadający indeksowi formy — rozwiązanie równania bisekcją. */
export function timeForFitnessIndex(index: number, distanceKm: number): number | null {
  if (!(index > 0) || !(distanceKm > 0) || !Number.isFinite(index) || !Number.isFinite(distanceKm)) return null;
  const meters = distanceKm * 1000;
  // f(t) maleje z czasem: dłuższy czas = mniejszy indeks.
  const f = (minutes: number) => vo2AtSpeed(meters / minutes) / sustainableVo2Fraction(minutes) - index;
  let lo = 0.5;
  let hi = 24 * 60;
  if (f(lo) < 0 || f(hi) > 0) return null;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) lo = mid;
    else hi = mid;
  }
  return ((lo + hi) / 2) * 60;
}

/** Tempo (s/km) przy danym ułamku indeksu formy. */
export function paceAtFitnessFraction(index: number, fraction: number): number {
  return 60000 / speedAtVo2(index * fraction);
}

/** Ułamek VO₂max dla tempa progowego wg Danielsa. */
export const THRESHOLD_VO2_FRACTION = 0.88;

export type ThresholdSource = "lab" | "formula" | "coefficients";

export interface ThresholdPace {
  pace: PaceRange;
  source: ThresholdSource;
}

/**
 * Tempo progowe wg kolejności ważności: badanie (LT2) > wzór Danielsa–Gilberta
 * (przy regularnym treningu) > współczynniki (mały staż; ostrożne, zwykle 5–15 s/km wolniej).
 */
export function thresholdPace(input: {
  t10k: number;
  fitnessIndex?: number;
  lt2PaceSecPerKm?: number;
}): ThresholdPace {
  if (input.lt2PaceSecPerKm !== undefined && input.lt2PaceSecPerKm > 0) {
    return { pace: { fast: input.lt2PaceSecPerKm, slow: input.lt2PaceSecPerKm }, source: "lab" };
  }
  if (input.fitnessIndex !== undefined && input.fitnessIndex > 0) {
    const pace = paceAtFitnessFraction(input.fitnessIndex, THRESHOLD_VO2_FRACTION);
    return { pace: { fast: pace, slow: pace }, source: "formula" };
  }
  return { pace: zonePace(input.t10k, "Q"), source: "coefficients" };
}
