import { decodeCalcState } from "@wydolni/core/calc-state";
import { formatDecimal, parseClock, parseDecimal, pbGap, RACE_DISTANCES, toKm } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";

export interface PbGapCard {
  /** różnica czasu, np. „2:30” */
  diff: string;
  /** np. „z 50:00 do 47:30 na 10 km” */
  basis: string;
  /** tempo docelowe, np. „4:45 min/km” */
  pace: string;
}

/**
 * Tresc karty „Ile do zyciowki” z parametrow adresu (te same pola co kalkulator). Liczby z core (pbGap),
 * bez danych zdrowotnych. Tekst bez polskich znakow — font next/og ich nie obsluguje.
 * Zwraca null, gdy brak poprawnych czasow/dystansu albo cel nie jest szybszy od obecnego wyniku.
 */
export function pbGapCard(query: URLSearchParams): PbGapCard | null {
  const { state } = decodeCalcState("pbGap", query);
  const unit = state.unit === "mi" ? "mi" : "km";
  let km: number | null;
  if (state.distance === "custom") {
    const n = parseDecimal(state.distanceCustom ?? "");
    km = n !== null && n > 0 ? toKm(n, unit) : null;
  } else {
    km = RACE_DISTANCES.find((d) => d.id === state.distance)?.km ?? null;
  }
  const current = parseClock(state.current ?? "");
  const target = parseClock(state.target ?? "");
  if (km === null || current === null || target === null || current <= 0 || target <= 0) return null;
  const gap = pbGap({ distanceKm: km, currentSeconds: current, targetSeconds: target });
  if (!gap || gap.diffSeconds <= 0) return null;
  return {
    diff: formatDuration(gap.diffSeconds),
    basis: `z ${formatDuration(current)} do ${formatDuration(target)} na ${formatDecimal(km, km % 1 === 0 ? 0 : 1)} km`,
    pace: `${formatPace(gap.targetPaceSecPerKm)} min/km`,
  };
}
