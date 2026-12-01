import { decodeCalcState } from "@wydolni/core/calc-state";
import {
  formatDecimal,
  formatTimeRange,
  parseClock,
  parseDecimal,
  PREDICTION_RANGE_KM,
  predictionTable,
  RACE_DISTANCES,
  raceDistanceKm,
  toKm,
} from "@wydolni/core/calculators";
import { formatDuration } from "@wydolni/core/time";

export interface PredictCardRow {
  /** np. „Polmaraton” (bez polskich znakow — font next/og ich nie obsluguje) */
  label: string;
  /** np. „1:46:10–1:50:30” */
  range: string;
}

export interface PredictCard {
  /** np. „z wyniku 50:00 na 10 km” */
  basis: string;
  rows: PredictCardRow[];
}

const CARD_TARGETS = [
  { id: "5k", label: "5 km" },
  { id: "10k", label: "10 km" },
  { id: "hm", label: "Polmaraton" },
  { id: "marathon", label: "Maraton" },
] as const;

/**
 * Tresc karty „Prognoza wyniku” z parametrow adresu (te same pola co kalkulator): przedzialy czasu na 5 km, 10 km,
 * polmaraton i maraton (bez dystansu, z ktorego liczymy). Tylko wyniki z core (Riegel + Daniels–Gilbert), bez danych
 * zdrowotnych. Null, gdy brak poprawnego wyniku albo dystans jest poza zakresem prognozy.
 */
export function predictCard(query: URLSearchParams): PredictCard | null {
  const { state } = decodeCalcState("predict", query);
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
  const targets = CARD_TARGETS.filter((c) => Math.abs(raceDistanceKm(c.id) - fromKm) > 1e-6);
  const table = predictionTable(seconds, fromKm, targets.map((c) => raceDistanceKm(c.id)));
  const rows = table.flatMap((row) => {
    const target = targets.find((c) => Math.abs(raceDistanceKm(c.id) - row.distanceKm) < 1e-6);
    return target ? [{ label: target.label, range: formatTimeRange(row.prediction.range.fast, row.prediction.range.slow) }] : [];
  });
  if (rows.length === 0) return null;
  return { basis: `z wyniku ${formatDuration(seconds)} na ${formatDecimal(fromKm, fromKm % 1 === 0 ? 0 : 1)} km`, rows };
}
