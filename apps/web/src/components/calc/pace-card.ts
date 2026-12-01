import { decodeCalcState } from "@wydolni/core/calc-state";
import {
  formatDistance,
  fromKm,
  paceInUnit,
  paceToPerKm,
  parseClock,
  parseDecimal,
  RACE_DISTANCES,
  solvePaceTimeDistance,
  toKm,
  type SolveFor,
} from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";

export interface PaceCard {
  /** wynik, którego szukano, np. „4:58 min/km”, „49:40” albo „10 km” */
  hero: string;
  /** czego szukano: pace / time / distance */
  solveFor: SolveFor;
  /** wszystkie trzy wartości, np. „10 km | 49:40 | 4:58 min/km” */
  basis: string;
}

/**
 * Treść karty „Tempo, czas, dystans” z parametrów adresu (te same pola co kalkulator). Liczy `solvePaceTimeDistance`
 * z core, bez danych zdrowotnych. Jednostki ASCII (font next/og nie ma polskich znaków). Null, gdy brak poprawnych danych.
 */
export function paceCard(query: URLSearchParams): PaceCard | null {
  const { state } = decodeCalcState("pace", query);
  const unit = state.unit === "mi" ? "mi" : "km";
  const solveFor = (state.solveFor === "time" || state.solveFor === "distance" ? state.solveFor : "pace") as SolveFor;
  let distance: number | null = null;
  if (state.distance === "custom") {
    const n = parseDecimal(state.distanceCustom ?? "");
    distance = n !== null && n > 0 ? toKm(n, unit) : null;
  } else {
    distance = RACE_DISTANCES.find((d) => d.id === state.distance)?.km ?? null;
  }
  const time = parseClock(state.time ?? "");
  const paceUnit = parseClock(state.pace ?? "");
  const result = solvePaceTimeDistance({
    solveFor,
    distanceKm: solveFor === "distance" ? null : distance,
    timeSeconds: solveFor === "time" ? null : time,
    paceSecPerKm: solveFor === "pace" || paceUnit === null ? null : paceToPerKm(paceUnit, unit),
  });
  if (!result) return null;
  const u = unit === "mi" ? "mi" : "km";
  const dist = `${formatDistance(fromKm(result.distanceKm, unit))} ${u}`;
  const dur = formatDuration(result.timeSeconds);
  const pace = `${formatPace(paceInUnit(result.paceSecPerKm, unit))} min/${u}`;
  const hero = solveFor === "pace" ? pace : solveFor === "time" ? dur : dist;
  return { hero, solveFor, basis: `${dist} | ${dur} | ${pace}` };
}
