// Percent of pace: the pace that corresponds to a given percentage of a reference speed
// ("85% of marathon pace"). Percent refers to speed, so a lower percent is a slower pace.
// pace = reference pace / (percent / 100).

export const PERCENT_PACE_RANGE = {
  paceSPerKm: { min: 120, max: 1800 },
  percent: { min: 50, max: 130 },
} as const;

/** Percentages shown in the table, slowest to fastest. */
export const PERCENT_PACE_STEPS: readonly number[] = [80, 85, 90, 95, 100, 105, 110];

export interface PercentPaceRow {
  percent: number;
  /** pace at this percentage of the reference speed [s/km], rounded to 1 s */
  paceSPerKm: number;
  /** speed [km/h], rounded to 0.1 */
  speedKmh: number;
}

/** null for a reference pace or percent outside the range, or non-finite input. */
export function paceAtPercent(referencePaceSPerKm: number, percent: number): PercentPaceRow | null {
  const { paceSPerKm: p, percent: pc } = PERCENT_PACE_RANGE;
  if (!Number.isFinite(referencePaceSPerKm) || referencePaceSPerKm < p.min || referencePaceSPerKm > p.max) return null;
  if (!Number.isFinite(percent) || percent < pc.min || percent > pc.max) return null;
  const pace = referencePaceSPerKm / (percent / 100);
  return {
    percent,
    paceSPerKm: Math.round(pace),
    speedKmh: Math.round((3600 / pace) * 10) / 10,
  };
}

/** Table for `PERCENT_PACE_STEPS`; null when the reference pace is outside the range. */
export function percentPaceTable(referencePaceSPerKm: number): PercentPaceRow[] | null {
  const rows = PERCENT_PACE_STEPS.map((pc) => paceAtPercent(referencePaceSPerKm, pc));
  return rows.every((r): r is PercentPaceRow => r !== null) ? rows : null;
}
