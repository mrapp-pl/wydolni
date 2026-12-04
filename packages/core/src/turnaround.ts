// Zawrotka: gdzie zawrócić na biegu na czas („biegnę 45 minut i wracam”), gdy droga powrotna ma być wolniejsza lub szybsza.
// Czyste funkcje; czasy do wyświetlenia przez formatDuration. Import: `@wydolni/core/turnaround`.

import { round2 } from "./round";

/** Dozwolona różnica tempa powrotu względem tempa w stronę zawrotki (%; dodatnia = wolniej). */
export const TURNAROUND_MIN_DELTA_PCT = -20;
export const TURNAROUND_MAX_DELTA_PCT = 50;

export type Turnaround = {
  /** Czas do zawrotki w pełnych sekundach. */
  readonly outSeconds: number;
  /** Czas z zawrotki do punktu startu w pełnych sekundach; out + back = całkowity czas. */
  readonly backSeconds: number;
  /** Dystans do zawrotki w km (2 miejsca). */
  readonly outKm: number;
  /** Tempo w drodze powrotnej w s/km (pełne sekundy). */
  readonly backPaceSecPerKm: number;
  /** Cała trasa tam i z powrotem w km (2 miejsca). */
  readonly totalKm: number;
};

/**
 * Zawrotka dla biegu tam i z powrotem po tej samej trasie. Tempo powrotu = tempo tam * (1 + delta/100), więc
 * czas do zawrotki to total / (2 + delta/100). Równe tempo daje dokładnie połowę czasu. Nieprawidłowe dane
 * (czas lub tempo ≤ 0 albo nieskończone, delta poza przedziałem) → null.
 */
export function turnaround(input: { totalSeconds: number; outPaceSecPerKm: number; returnDeltaPct?: number }): Turnaround | null {
  const { totalSeconds, outPaceSecPerKm, returnDeltaPct = 0 } = input;
  if (!(totalSeconds > 0) || !Number.isFinite(totalSeconds)) return null;
  if (!(outPaceSecPerKm > 0) || !Number.isFinite(outPaceSecPerKm)) return null;
  if (!Number.isFinite(returnDeltaPct) || returnDeltaPct < TURNAROUND_MIN_DELTA_PCT || returnDeltaPct > TURNAROUND_MAX_DELTA_PCT) return null;
  const factor = 1 + returnDeltaPct / 100;
  const total = Math.round(totalSeconds);
  const outSeconds = Math.round(total / (1 + factor));
  const outKm = outSeconds / outPaceSecPerKm;
  return {
    outSeconds,
    backSeconds: total - outSeconds,
    outKm: round2(outKm),
    backPaceSecPerKm: Math.round(outPaceSecPerKm * factor),
    totalKm: round2(outKm * 2),
  };
}
