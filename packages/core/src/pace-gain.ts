// „Ile zyskam, biegnąc szybciej”: dla bieżącego tempa i zmiany tempa (s/km) liczy czas na 5 km, 10 km,
// półmaratonie i maratonie przed, po i oszczędność. Czysta arytmetyka, bez prognozowania formy.

import { DISTANCE_KM } from "./paces";

export const PACE_GAIN_RANGE = {
  paceSPerKm: { min: 120, max: 1200 },
  /** zmiana tempa [s/km]; tempo po zmianie musi zostać ≥ 60 s/km */
  deltaSPerKm: { min: 1, max: 120 },
} as const;

export interface PaceGainRow {
  id: keyof typeof DISTANCE_KM;
  beforeSeconds: number;
  afterSeconds: number;
  savedSeconds: number;
}

/** null poza zakresem (tempo 2:00–20:00/km, zmiana 1–120 s/km, tempo po zmianie ≥ 1:00/km). */
export function paceGainTable(paceSPerKm: number, deltaSPerKm: number): PaceGainRow[] | null {
  const p = PACE_GAIN_RANGE.paceSPerKm;
  const d = PACE_GAIN_RANGE.deltaSPerKm;
  if (!Number.isFinite(paceSPerKm) || paceSPerKm < p.min || paceSPerKm > p.max) return null;
  if (!Number.isFinite(deltaSPerKm) || deltaSPerKm < d.min || deltaSPerKm > d.max) return null;
  const faster = paceSPerKm - deltaSPerKm;
  if (faster < 60) return null;
  return (Object.keys(DISTANCE_KM) as (keyof typeof DISTANCE_KM)[]).map((id) => {
    const km = DISTANCE_KM[id];
    return { id, beforeSeconds: paceSPerKm * km, afterSeconds: faster * km, savedSeconds: deltaSPerKm * km };
  });
}
