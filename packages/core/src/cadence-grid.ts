// Pace × cadence → stride length grid for /tabela-tempa/kadencja-i-dlugosc-kroku.
// Pure arithmetic on top of `stepLengthM`; it says nothing about an "ideal" cadence.

import { stepLengthM } from "./calculators";

/** Paces on the grid [s/km]: 4:00 … 7:30 every 30 s. */
export const CADENCE_GRID_PACES: readonly number[] = Array.from({ length: 8 }, (_, i) => 240 + i * 30);

/** Cadences on the grid [steps/min, both feet]: 150 … 190 every 10. */
export const CADENCE_GRID_SPM: readonly number[] = [150, 160, 170, 180, 190];

export interface CadenceGridRow {
  paceSecPerKm: number;
  /** Stride length in whole centimetres, in the order of `CADENCE_GRID_SPM`. */
  strideCm: number[];
}

/** Stride length (whole cm) for each pace row and cadence column. */
export function cadenceStrideGrid(
  paces: readonly number[] = CADENCE_GRID_PACES,
  cadences: readonly number[] = CADENCE_GRID_SPM,
): CadenceGridRow[] {
  const rows: CadenceGridRow[] = [];
  for (const paceSecPerKm of paces) {
    const strideCm: number[] = [];
    for (const c of cadences) {
      const m = stepLengthM(paceSecPerKm, c);
      if (m === null) return [];
      strideCm.push(Math.round(m * 100));
    }
    rows.push({ paceSecPerKm, strideCm });
  }
  return rows;
}
