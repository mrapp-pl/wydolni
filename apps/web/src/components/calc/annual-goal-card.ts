import { annualGoal } from "@wydolni/core/annual-goal";
import { decodeCalcState } from "@wydolni/core/calc-state";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";

export interface AnnualGoalCard {
  /** np. „1000 km w 2027” */
  headline: string;
  /** np. „19,2 km tygodniowo” */
  perWeek: string;
  /** np. „3 biegi w tygodniu po 6,4 km” */
  perRun: string;
}

/** Liczba biegów → forma w mianowniku/dopełniaczu: 1 bieg, 2–4 biegi, reszta biegów. */
function runsWord(n: number): string {
  if (n === 1) return "bieg";
  const last = n % 10;
  return last >= 2 && last <= 4 && (n < 12 || n > 14) ? "biegi" : "biegow";
}

/**
 * Treść karty „Mój cel” z parametrów adresu (te same pola co kalkulator). Bez imion i bez danych zdrowotnych:
 * tylko cel, rok i wynik rozkładu. Teksty bez polskich znaków — font next/og ich nie obsługuje.
 * Zwraca null, gdy nie ma poprawnego celu.
 */
export function annualGoalCard(query: URLSearchParams): AnnualGoalCard | null {
  const { state } = decodeCalcState("annualGoal", query);
  const goalKm = parseDecimal(state.goal ?? "");
  if (goalKm === null || goalKm <= 0 || goalKm > 100000) return null;
  const year = Number(state.year);
  const runs = state.runs ? Number(state.runs) : 3;
  if (!Number.isInteger(runs) || runs < 1 || runs > 14) return null;
  const result = annualGoal({ goalKm, year, today: `${year}-01-01`, runsPerWeek: runs });
  if (!result) return null;
  return {
    headline: `${formatDecimal(goalKm, goalKm % 1 === 0 ? 0 : 1)} km w ${year}`,
    perWeek: `${formatDecimal(result.kmPerWeek, 1)} km tygodniowo`,
    perRun: `${runs} ${runsWord(runs)} w tygodniu po ${formatDecimal(result.kmPerRun, 1)} km`,
  };
}
