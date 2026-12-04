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

/** Rozbieżność dwóch wyników (po sprowadzeniu do tego samego dystansu), od której mówimy „umiarkowana” / „duża”. */
export const CROSS_CHECK = { closeBelowPct: 2, wideAbovePct: 5 } as const;

export type AgreementLevel = "close" | "moderate" | "wide";

export interface CrossCheckRow {
  id: keyof typeof DISTANCE_KM;
  /** prognoza z pierwszego wyniku (standardowy wykładnik 1,06), s */
  fromASeconds: number;
  /** prognoza z drugiego wyniku (standardowy wykładnik 1,06), s */
  fromBSeconds: number;
  /** prognoza z własnym wykładnikiem z obu wyników, s; `null`, gdy wykładnika nie da się wyznaczyć */
  personalSeconds: number | null;
}

export interface CrossCheckResult {
  rows: CrossCheckRow[];
  /** własny wykładnik albo `null` (dystanse zbyt bliskie lub wykładnik poza zakresem → liczymy standardowym) */
  exponent: number | null;
  /** różnica prognoz z obu wyników w % (taka sama na każdym dystansie przy tym samym wykładniku) */
  spreadPct: number;
  agreement: AgreementLevel;
}

/**
 * Sprawdzenie krzyżowe: dwa wyniki → prognoza z każdego (standardowy wykładnik), prognoza z własnym wykładnikiem
 * (przez `personalExponent`) i rozrzut. Im większa rozbieżność, tym mniej pewne oszacowanie. `null` przy błędnych danych.
 */
export function effortCrossCheck(a: RaceResult, b: RaceResult): CrossCheckResult | null {
  const values = [a.km, a.seconds, b.km, b.seconds];
  if (values.some((v) => !Number.isFinite(v) || v <= 0)) return null;
  const personal = personalExponent(a, b);
  const standard = PERSONAL_EXPONENT.standard;
  const rows = (Object.keys(DISTANCE_KM) as (keyof typeof DISTANCE_KM)[]).map((id) => ({
    id,
    fromASeconds: riegel(a.seconds, a.km, DISTANCE_KM[id], standard)!,
    fromBSeconds: riegel(b.seconds, b.km, DISTANCE_KM[id], standard)!,
    personalSeconds: personal?.rows.find((r) => r.id === id)?.personalSeconds ?? null,
  }));
  const first = rows[0]!;
  const spreadPct = (Math.abs(first.fromASeconds - first.fromBSeconds) / Math.min(first.fromASeconds, first.fromBSeconds)) * 100;
  const agreement: AgreementLevel =
    spreadPct <= CROSS_CHECK.closeBelowPct ? "close" : spreadPct <= CROSS_CHECK.wideAbovePct ? "moderate" : "wide";
  return { rows, exponent: personal?.exponent ?? null, spreadPct, agreement };
}
