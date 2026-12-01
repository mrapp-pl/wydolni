import { decodeCalcState } from "@wydolni/core/calc-state";
import {
  formatPaceRange,
  paceInUnit,
  parseClock,
  parseDecimal,
  RACE_DISTANCES,
  t10kFromAnyResult,
  toKm,
} from "@wydolni/core/calculators";
import { t10kFromResult, trainingPaces, type PaceZone } from "@wydolni/core/paces";
import { formatPace } from "@wydolni/core/time";

export interface TrainingPacesCardRow {
  /** np. „Prog” (bez polskich znakow — font next/og ich nie obsluguje) */
  label: string;
  /** np. „4:35–4:45” */
  range: string;
}

export interface TrainingPacesCard {
  /** tempo 10 km, np. „5:00 min/km” */
  hero: string;
  rows: TrainingPacesCardRow[];
}

const CARD_ZONES: readonly { zone: PaceZone; label: string }[] = [
  { zone: "E", label: "Easy" },
  { zone: "Q", label: "Prog" },
  { zone: "THM", label: "Tempo polmaratonu" },
  { zone: "T10K", label: "Tempo 10 km" },
  { zone: "I", label: "VO2max" },
];

/**
 * Tresc karty „Tempa treningowe” z parametrow adresu (te same pola co kalkulator): tempo 10 km i kilka stref z core.
 * Bez danych zdrowotnych. Null, gdy brak poprawnego wyniku.
 */
export function trainingPacesCard(query: URLSearchParams): TrainingPacesCard | null {
  const { state } = decodeCalcState("trainingPaces", query);
  const unit = state.unit === "mi" ? "mi" : "km";
  let t10k: number | null;
  if (state.source === "test30") {
    const km = parseDecimal(state.testKm ?? "");
    t10k = km !== null && km > 0 && km <= 15 ? t10kFromResult({ kind: "test30", distanceKm: km, beginner: state.beginner === "1" }) : null;
  } else {
    let km: number | null;
    if (state.distance === "custom") {
      const n = parseDecimal(state.distanceCustom ?? "");
      km = n !== null && n > 0 ? toKm(n, unit) : null;
    } else {
      km = RACE_DISTANCES.find((d) => d.id === state.distance)?.km ?? null;
    }
    const seconds = parseClock(state.time ?? "");
    t10k = km !== null && seconds !== null ? t10kFromAnyResult(km, seconds) : null;
  }
  if (t10k === null) return null;
  const paces = trainingPaces(t10k);
  const u = unit === "mi" ? "mi" : "km";
  return {
    hero: `${formatPace(paceInUnit(t10k, unit))} min/${u}`,
    rows: CARD_ZONES.map(({ zone, label }) => ({ label, range: formatPaceRange(paces[zone], unit) })),
  };
}
