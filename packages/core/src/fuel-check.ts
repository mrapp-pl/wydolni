// „Czy wsparłem dni, które się liczą”: zapisane węglowodany i białko vs potrzeby dni ciężkich (akcent, długi, start).
// Zwraca tylko dane i kody powodów — tekst pisze interfejs. Dzień bez zapisów to `unknown`, nigdy `low`
// (nie wiemy, co zjedzono — nie oceniamy). Cele pochodzą z `dayTarget(...).macros` (`fuelTargetFromMacros`).

import type { DayKind } from "./meals";

/** Dni, które oceniamy; reszta (wolny, spokojny, brak typu) jest pomijana. */
export const FUEL_CHECK_KINDS: readonly DayKind[] = ["quality", "long", "race"];

/** Poniżej tej części celu uznajemy zapis za niski (`low`). */
export const FUEL_LOW_BELOW = 0.8;

export type FuelStatus = "ok" | "low" | "none" | "unknown";

export interface FuelTarget {
  /** dolna granica węglowodanów dnia (g) — `macros.carbsRangeG.min` */
  carbsMinG: number;
  /** białko dnia (g) — `macros.proteinG` */
  proteinG: number;
}

export interface FuelLogged {
  kcal: number;
  carbsG: number | null;
  proteinG: number | null;
}

export interface FuelDayInput {
  /** `YYYY-MM-DD` */
  day: string;
  kind: DayKind | null;
  /** zapisane na ten dzień; null / brak posiłków = nie logowano */
  logged: FuelLogged | null;
  target: FuelTarget;
}

export interface FuelNutrientResult {
  status: FuelStatus;
  targetG: number;
  loggedG: number | null;
  /** ile g brakuje do celu (0 gdy ok albo nieznane) */
  gapG: number;
}

export interface FuelDayResult {
  day: string;
  kind: DayKind;
  carbs: FuelNutrientResult;
  protein: FuelNutrientResult;
  /** kody powodów, np. `carbs-low`, `protein-low`, `carbs-none`, `not-logged` */
  reasons: string[];
}

export interface FuelWeek {
  days: FuelDayResult[];
  /** dni ciężkie z zapisem (ok + low + none) */
  assessed: number;
  /** dni ciężkie, w których węglowodany albo białko są `low` */
  lowDays: number;
  unknownDays: number;
}

export function fuelTargetFromMacros(macros: { carbsRangeG: { min: number }; proteinG: number }): FuelTarget {
  return { carbsMinG: macros.carbsRangeG.min, proteinG: macros.proteinG };
}

function nutrient(value: number | null, target: number): FuelNutrientResult {
  const targetG = Math.max(0, target);
  if (value === null || !Number.isFinite(value) || value <= 0) return { status: "none", targetG, loggedG: value ?? null, gapG: targetG };
  const ok = value >= targetG * FUEL_LOW_BELOW;
  return { status: ok ? "ok" : "low", targetG, loggedG: value, gapG: ok ? 0 : Math.round((targetG - value) * 10) / 10 };
}

const UNKNOWN = (targetG: number): FuelNutrientResult => ({ status: "unknown", targetG: Math.max(0, targetG), loggedG: null, gapG: 0 });

export function fuelCheck(days: readonly FuelDayInput[]): FuelWeek {
  const results: FuelDayResult[] = [];
  for (const d of days) {
    if (d.kind === null || !FUEL_CHECK_KINDS.includes(d.kind)) continue;
    const logged = d.logged !== null && Number.isFinite(d.logged.kcal) && d.logged.kcal > 0 ? d.logged : null;
    if (!logged) {
      results.push({ day: d.day, kind: d.kind, carbs: UNKNOWN(d.target.carbsMinG), protein: UNKNOWN(d.target.proteinG), reasons: ["not-logged"] });
      continue;
    }
    const carbs = nutrient(logged.carbsG, d.target.carbsMinG);
    const protein = nutrient(logged.proteinG, d.target.proteinG);
    results.push({
      day: d.day,
      kind: d.kind,
      carbs,
      protein,
      reasons: [
        ...(carbs.status === "ok" ? [] : [`carbs-${carbs.status}`]),
        ...(protein.status === "ok" ? [] : [`protein-${protein.status}`]),
      ],
    });
  }
  const unknownDays = results.filter((r) => r.carbs.status === "unknown").length;
  return {
    days: results,
    assessed: results.length - unknownDays,
    lowDays: results.filter((r) => r.carbs.status === "low" || r.protein.status === "low").length,
    unknownDays,
  };
}
