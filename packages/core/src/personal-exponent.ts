// „Twój wykładnik wytrzymałości”: z dwóch wyników na różnych dystansach liczymy własny wykładnik
// Riegela (k = ln(T2/T1) / ln(D2/D1)) i prognozy na 5 km, 10 km, półmaraton i maraton.
// Wynik orientacyjny — czysta arytmetyka, bez oceny zdrowia.

import { DISTANCE_KM } from "./paces";
import { riegel } from "./predict";

export const PERSONAL_EXPONENT = {
  /** wykładnik poza tym zakresem uznajemy za błąd danych */
  min: 1.0,
  max: 1.2,
  /** typowy wykładnik Riegela */
  standard: 1.06,
  /** poniżej = tempo siada wolniej niż zwykle (profil „wytrzymałościowy”) */
  enduranceBelow: 1.04,
  /** powyżej = tempo siada szybciej niż zwykle (profil „szybkościowy”) */
  speedAbove: 1.08,
  /** dłuższy dystans co najmniej tyle razy dłuższy od krótszego */
  minDistanceRatio: 1.5,
} as const;

export interface RaceResult {
  km: number;
  seconds: number;
}

export type ExponentProfile = "endurance" | "typical" | "speed";

export interface PersonalExponentRow {
  id: keyof typeof DISTANCE_KM;
  /** prognoza z własnym wykładnikiem, s */
  personalSeconds: number;
  /** prognoza ze standardowym 1,06, s */
  standardSeconds: number;
}

export interface PersonalExponentResult {
  exponent: number;
  profile: ExponentProfile;
  rows: PersonalExponentRow[];
}

/**
 * Wykładnik z dwóch wyników. `null`, gdy dane nieprawidłowe: dystanse zbyt bliskie, krótszy dystans
 * wolniejszy w całości niż dłuższy, albo wykładnik poza 1,00–1,20. Prognozy liczone od dłuższego wyniku.
 */
export function personalExponent(a: RaceResult, b: RaceResult): PersonalExponentResult | null {
  const values = [a.km, a.seconds, b.km, b.seconds];
  if (values.some((v) => !Number.isFinite(v) || v <= 0)) return null;
  const [short, long] = a.km <= b.km ? [a, b] : [b, a];
  if (long.km / short.km < PERSONAL_EXPONENT.minDistanceRatio) return null;
  const exponent = Math.log(long.seconds / short.seconds) / Math.log(long.km / short.km);
  if (!(exponent >= PERSONAL_EXPONENT.min && exponent <= PERSONAL_EXPONENT.max)) return null;
  const profile: ExponentProfile =
    exponent < PERSONAL_EXPONENT.enduranceBelow ? "endurance" : exponent > PERSONAL_EXPONENT.speedAbove ? "speed" : "typical";
  const rows = (Object.keys(DISTANCE_KM) as (keyof typeof DISTANCE_KM)[]).map((id) => ({
    id,
    personalSeconds: riegel(long.seconds, long.km, DISTANCE_KM[id], exponent)!,
    standardSeconds: riegel(long.seconds, long.km, DISTANCE_KM[id], PERSONAL_EXPONENT.standard)!,
  }));
  return { exponent, profile, rows };
}
