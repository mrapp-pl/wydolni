// Przelicznik nachylenia bieżni: prędkość + nachylenie (%) → równoważne tempo na płaskim.
//
// Źródło: Minetti A.E. i in. (2002), „Energy cost of walking and running at extreme uphill and
// downhill slopes”, J Appl Physiol 93:1039–1046. Koszt energetyczny biegu (J/kg/m) dla nachylenia i
// (ułamek, np. 0,05 = 5 %): Cr(i) = 155,4·i⁵ − 30,4·i⁴ − 43,3·i³ + 46,3·i² + 19,5·i + 3,6.
// Zakładamy tę samą moc metaboliczną (wysiłek): v_płasko = v · Cr(i) / Cr(0).
// To przybliżenie dla „takiego samego wysiłku”, nie porada treningowa. Bieżnia bez nachylenia
// (0 %) nie jest korygowana o opór powietrza (patrz Jones i Doust 1996 — ~1 % nachylenia).

import { formatPace } from "./time";
import { round2 } from "./round";

export const TREADMILL_GRADE_RANGE = { min: 0, max: 15 } as const;
export const TREADMILL_SPEED_RANGE_KMH = { min: 6, max: 25 } as const;

export interface TreadmillEquivalent {
  /** prędkość na płaskim [km/h], tej samej mocy co na bieżni z nachyleniem */
  flatSpeedKmh: number;
  /** tempo na płaskim [s/km], zaokrąglone do pełnej sekundy */
  flatPaceSecPerKm: number;
  /** tempo na bieżni [s/km], zaokrąglone do pełnej sekundy */
  treadmillPaceSecPerKm: number;
  /** o ile s/km szybsze jest równoważne tempo na płaskim niż tempo na bieżni */
  gainSecPerKm: number;
  /** tempo na płaskim jako „m:ss” */
  flatPaceLabel: string;
}

/** Koszt energetyczny biegu wg Minettiego [J/kg/m]; `grade` jako ułamek. */
export function runningCostMinetti(grade: number): number {
  const g = grade;
  return 155.4 * g ** 5 - 30.4 * g ** 4 - 43.3 * g ** 3 + 46.3 * g ** 2 + 19.5 * g + 3.6;
}

/**
 * Prędkość [km/h] i nachylenie [%] → równoważne tempo na płaskim.
 * `null` poza zakresem (nachylenie 0–15 %, prędkość 6–25 km/h) albo dla niepoprawnych liczb.
 */
export function treadmillEquivalent(speedKmh: number, gradePercent: number): TreadmillEquivalent | null {
  if (!Number.isFinite(speedKmh) || !Number.isFinite(gradePercent)) return null;
  if (speedKmh < TREADMILL_SPEED_RANGE_KMH.min || speedKmh > TREADMILL_SPEED_RANGE_KMH.max) return null;
  if (gradePercent < TREADMILL_GRADE_RANGE.min || gradePercent > TREADMILL_GRADE_RANGE.max) return null;
  const factor = runningCostMinetti(gradePercent / 100) / runningCostMinetti(0);
  const flatSpeedKmh = speedKmh * factor;
  const treadmillPaceSecPerKm = Math.round(3600 / speedKmh);
  const flatPaceSecPerKm = Math.round(3600 / flatSpeedKmh);
  return {
    flatSpeedKmh: round2(flatSpeedKmh),
    flatPaceSecPerKm,
    treadmillPaceSecPerKm,
    gainSecPerKm: treadmillPaceSecPerKm - flatPaceSecPerKm,
    flatPaceLabel: formatPace(flatPaceSecPerKm),
  };
}

/** Tempo na bieżni [s/km] i nachylenie [%] → równoważne tempo na płaskim (jak wyżej). */
export function treadmillEquivalentFromPace(paceSecPerKm: number, gradePercent: number): TreadmillEquivalent | null {
  if (!Number.isFinite(paceSecPerKm) || paceSecPerKm <= 0) return null;
  return treadmillEquivalent(3600 / paceSecPerKm, gradePercent);
}

export const SLOPE_GRADE_RANGE = { min: -30, max: 30 } as const;
/** Powyżej tego nachylenia (%) większość biegaczy w terenie przechodzi do marszu — model dalej liczy, ale to ostrzeżenie. */
export const SLOPE_WALK_GRADE = 15;

export interface SlopePace {
  gradePercent: number;
  /** tempo na nachyleniu [s/km] przy takim samym wysiłku jak `flatPaceSecPerKm` po płaskim, pełne sekundy */
  paceSecPerKm: number;
  paceLabel: string;
  /** różnica względem płaskiego [s/km]; dodatnia = wolniej */
  deltaSecPerKm: number;
}

/**
 * Tempo po płaskim [s/km] + nachylenie [%] (−30…30, ujemne = zbieg) → tempo na nachyleniu przy tym samym
 * wysiłku metabolicznym (Minetti i in. 2002; ten sam wzór co `treadmillEquivalent`, odwrócony).
 * Model nie uwzględnia techniki zbiegu ani zmęczenia mięśni — przy stromych zbiegach realne tempo bywa wolniejsze.
 * `null` dla niepoprawnych liczb, tempa spoza 2:00–15:00 min/km albo nachylenia spoza zakresu.
 */
export function slopePace(flatPaceSecPerKm: number, gradePercent: number): SlopePace | null {
  if (!Number.isFinite(flatPaceSecPerKm) || !Number.isFinite(gradePercent)) return null;
  if (flatPaceSecPerKm < 120 || flatPaceSecPerKm > 900) return null;
  if (gradePercent < SLOPE_GRADE_RANGE.min || gradePercent > SLOPE_GRADE_RANGE.max) return null;
  const factor = runningCostMinetti(gradePercent / 100) / runningCostMinetti(0);
  if (!(factor > 0)) return null;
  // ta sama moc: v_nachylenie = v_płasko / (Cr(i)/Cr(0)) → tempo rośnie razy czynnik kosztu
  const paceSecPerKm = Math.round(flatPaceSecPerKm * factor);
  return {
    gradePercent,
    paceSecPerKm,
    paceLabel: formatPace(paceSecPerKm),
    deltaSecPerKm: paceSecPerKm - Math.round(flatPaceSecPerKm),
  };
}

export interface FlatEquivalentPace {
  gradePercent: number;
  /** tempo na nachyleniu, od którego liczymy [s/km], pełne sekundy */
  slopePaceSecPerKm: number;
  /** równoważne tempo po płaskim [s/km] przy takim samym wysiłku, pełne sekundy */
  flatPaceSecPerKm: number;
  flatLabel: string;
}

/**
 * Odwrotność `slopePace`: tempo na nachyleniu [s/km] (2:00–40:00 min/km) + nachylenie [%] (−30…30) → tempo po płaskim
 * przy tym samym wysiłku metabolicznym (Minetti i in. 2002). Wynik musi mieścić się w 2:00–15:00 min/km, inaczej `null`.
 * Szacunek: model nie uwzględnia techniki zbiegu ani zmęczenia.
 */
export function flatEquivalentPace(slopePaceSecPerKm: number, gradePercent: number): FlatEquivalentPace | null {
  if (!Number.isFinite(slopePaceSecPerKm) || !Number.isFinite(gradePercent)) return null;
  if (slopePaceSecPerKm < 120 || slopePaceSecPerKm > 2400) return null;
  if (gradePercent < SLOPE_GRADE_RANGE.min || gradePercent > SLOPE_GRADE_RANGE.max) return null;
  const factor = runningCostMinetti(gradePercent / 100) / runningCostMinetti(0);
  if (!(factor > 0)) return null;
  const flat = Math.round(slopePaceSecPerKm / factor);
  if (flat < 120 || flat > 900) return null;
  return { gradePercent, slopePaceSecPerKm: Math.round(slopePaceSecPerKm), flatPaceSecPerKm: flat, flatLabel: formatPace(flat) };
}

/** Tabela tempa na nachyleniach (domyślnie −10…+20 % co 5 pp) dla tego samego wysiłku. */
export function slopePaceTable(flatPaceSecPerKm: number, grades: readonly number[] = [-10, -5, 0, 5, 10, 15, 20]): SlopePace[] {
  return grades.map((g) => slopePace(flatPaceSecPerKm, g)).filter((r): r is SlopePace => r !== null);
}
