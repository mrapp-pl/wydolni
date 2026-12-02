// Porównanie dwóch wyników na tym samym dystansie: różnica w sekundach, zmiana w procentach, tempo każdego wyniku.
// Czysta logika bez UI; czas i tempo do wyświetlenia przez formatDuration/formatPace z ./time.
// Import: `@wydolni/core/result-compare`.

import { round1 } from "./round";
import { paceFrom } from "./time";

export type ResultComparison = {
  /** Czas A i B w sekundach (bez zaokrąglania). */
  readonly secondsA: number;
  readonly secondsB: number;
  /** B − A w pełnych sekundach: ujemne = B szybszy, dodatnie = B wolniejszy. */
  readonly diffSeconds: number;
  /** Zmiana B względem A w %, 1 miejsce po przecinku (ujemna = B szybszy). */
  readonly changePercent: number;
  /** Tempo A i B w s/km (do formatPace). */
  readonly paceA: number;
  readonly paceB: number;
  /** Różnica tempa B − A w pełnych s/km. */
  readonly paceDiffSeconds: number;
  readonly verdict: "equal" | "bFaster" | "bSlower";
};

const valid = (n: number) => Number.isFinite(n) && n > 0;

/**
 * Porównuje dwa czasy (s) na dystansie `distanceKm`. Dane nieskończone, zero albo ujemne → null.
 * Różnice liczone z zaokrąglonych do pełnych sekund czasów, żeby tabela się zgadzała z wyświetlanymi wartościami.
 */
export function compareResults(distanceKm: number, secondsA: number, secondsB: number): ResultComparison | null {
  if (!valid(distanceKm) || !valid(secondsA) || !valid(secondsB)) return null;
  const a = Math.round(secondsA);
  const b = Math.round(secondsB);
  if (a <= 0 || b <= 0) return null;
  const diffSeconds = b - a;
  const paceA = paceFrom(a, distanceKm);
  const paceB = paceFrom(b, distanceKm);
  if (paceA === null || paceB === null) return null;
  return {
    secondsA: a,
    secondsB: b,
    diffSeconds,
    changePercent: diffSeconds === 0 ? 0 : round1(((b - a) / a) * 100),
    paceA,
    paceB,
    paceDiffSeconds: Math.round(paceB) - Math.round(paceA),
    verdict: diffSeconds === 0 ? "equal" : diffSeconds < 0 ? "bFaster" : "bSlower",
  };
}
