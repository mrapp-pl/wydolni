// Propozycja aktualizacji T10K z najlepszych wysiłków (Forma 2/3). Czysta funkcja: niczego nie zapisuje
// i nie zmienia profilu — zwraca tylko propozycję z uzasadnieniem po polsku albo null („brak sugestii”).
// Wejście: wysiłki z aktywności BEZ `source = 'strava'` (filtr po stronie wywołującego).
// Do T10K używamy t10kFromResult (5 km, 10 km, 30 min); okno 20 min nie ma przelicznika i jest pomijane.

import type { BestEffort } from "./best-efforts";
import { t10kFromResult } from "./paces";
import { formatDuration, formatPace } from "./time";

/** Poprawa liczy się od 2% tempa; pogorszenie dopiero od 4% (jeden wolny bieg nie znaczy spadku formy). */
export const IMPROVE_THRESHOLD = 0.02;
export const DECLINE_THRESHOLD = 0.04;

export interface DatedEffort {
  effort: BestEffort;
  /** dzień aktywności, `YYYY-MM-DD` (lokalny) */
  date: string;
}

export interface FitnessUpdateSuggestion {
  direction: "faster" | "slower";
  currentT10kSPerKm: number;
  suggestedT10kSPerKm: number;
  /** (propozycja − obecne) / obecne; ujemne = szybciej */
  changeFraction: number;
  basis: DatedEffort;
  reason: string;
}

function t10kFromEffort(e: BestEffort): number | null {
  switch (e.key) {
    case "5k":
      return t10kFromResult({ kind: "5k", timeSeconds: e.durationS });
    case "10k":
      return t10kFromResult({ kind: "10k", timeSeconds: e.durationS });
    case "30min":
      return t10kFromResult({ kind: "test30", distanceKm: e.distanceM / 1000 });
    case "20min":
      return null;
  }
}

const EFFORT_LABEL: Record<BestEffort["key"], string> = {
  "5k": "najlepszy 5 km",
  "10k": "najlepszy 10 km",
  "20min": "najlepsze 20 min",
  "30min": "najlepsze 30 min",
};

/** `2026-11-12` → `12.11`; niepoprawny zapis zwracamy bez zmian. */
function shortDate(date: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(date);
  return m ? `${m[2]}.${m[1]}` : date;
}

export function suggestFitnessUpdate(
  efforts: readonly DatedEffort[],
  profile: { t10kSPerKm: number },
): FitnessUpdateSuggestion | null {
  const current = profile.t10kSPerKm;
  if (!Number.isFinite(current) || current <= 0) return null;

  let best: { item: DatedEffort; t10k: number } | null = null;
  for (const item of efforts) {
    if (item.effort.confidence !== "high") continue;
    const t10k = t10kFromEffort(item.effort);
    if (t10k === null || !Number.isFinite(t10k) || t10k <= 0) continue;
    if (best === null || t10k < best.t10k) best = { item, t10k };
  }
  if (best === null) return null;

  const change = (best.t10k - current) / current;
  const direction = change < 0 ? "faster" : "slower";
  if (direction === "faster" ? -change < IMPROVE_THRESHOLD : change < DECLINE_THRESHOLD) return null;

  const label = EFFORT_LABEL[best.item.effort.key];
  const reason =
    `Twój ${label} z ${shortDate(best.item.date)} (${formatDuration(best.item.effort.durationS)}) ` +
    `sugeruje T10K ${formatPace(best.t10k)}/km, obecnie ${formatPace(current)}/km.`;
  return {
    direction,
    currentT10kSPerKm: current,
    suggestedT10kSPerKm: best.t10k,
    changeFraction: change,
    basis: best.item,
    reason,
  };
}
