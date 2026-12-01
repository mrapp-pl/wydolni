import { decodeCalcState } from "@wydolni/core/calc-state";
import {
  formatDecimal,
  formatTimeRange,
  marathonPrediction,
  parseClock,
  parseDecimal,
  PREDICTION_RANGE_KM,
  RACE_DISTANCES,
  toKm,
} from "@wydolni/core/calculators";
import { formatDuration } from "@wydolni/core/time";

export interface MarathonCard {
  /** np. „3:50:10–4:02:30” */
  range: string;
  /** np. „z wyniku 1:45:00 na 21,1 km” */
  basis: string;
}

/**
 * Tresc karty „Prognoza maratonu” z parametrow adresu (te same pola co kalkulator). Tylko wynik z core
 * (Riegel + Daniels–Gilbert), bez danych zdrowotnych. Tekst bez polskich znakow — font next/og ich nie obsluguje.
 * Zwraca null, gdy brak poprawnego wyniku, dystans jest poza zakresem albo to juz dystans maratonu.
 */
export function marathonCard(query: URLSearchParams): MarathonCard | null {
  const { state } = decodeCalcState("marathon", query);
  const unit = state.unit === "mi" ? "mi" : "km";
  let fromKm: number | null;
  if (state.distance === "custom") {
    const n = parseDecimal(state.distanceCustom ?? "");
    fromKm = n !== null && n > 0 ? toKm(n, unit) : null;
  } else {
    fromKm = RACE_DISTANCES.find((d) => d.id === state.distance)?.km ?? null;
  }
  const seconds = parseClock(state.time ?? "");
  if (fromKm === null || seconds === null || seconds <= 0) return null;
  if (fromKm < PREDICTION_RANGE_KM.min - 1e-9 || fromKm > PREDICTION_RANGE_KM.max + 1e-9) return null;
  const row = marathonPrediction(seconds, fromKm);
  if (!row) return null;
  const { fast, slow } = row.prediction.range;
  return {
    range: formatTimeRange(fast, slow),
    basis: `z wyniku ${formatDuration(seconds)} na ${formatDecimal(fromKm, fromKm % 1 === 0 ? 0 : 1)} km`,
  };
}
