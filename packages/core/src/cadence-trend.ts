// Easy-run cadence over a training block (#2166): weekly median cadence of easy runs over 8 weeks and the change between
// the first and the last 3 usable weeks. Same runs and week buckets as the aerobic efficiency trend (#2147).
// Description only: no target cadence, no advice.
import { easyBlock, easyBlockRuns, type EfficiencyTrendRun } from "./efficiency-factor";

export const CADENCE_TREND = {
  /** plausible running cadence, steps per minute (both feet) */
  minSpm: 120,
  maxSpm: 230,
} as const;

export interface CadenceTrendRun extends Omit<EfficiencyTrendRun, "distanceM" | "avgHeartRateBpm"> {
  avgHeartRateBpm?: number | null;
  /** average cadence, steps per minute; null when the file had none */
  cadenceSpm: number | null;
}

export interface CadenceTrend {
  /** median of the last 3 usable weeks, whole steps per minute */
  currentSpm: number;
  /** last 3 vs first 3 usable weeks, whole steps per minute (positive = higher cadence) */
  change: number;
  runs: number;
}

/** Null with fewer than `EF_TREND.minWeeks` weeks that have an easy run with a plausible cadence. */
export function cadenceTrend(runs: readonly CadenceTrendRun[], today: string, easyMaxHr?: number | null): CadenceTrend | null {
  const values = easyBlockRuns(runs, today, easyMaxHr).flatMap((r) =>
    r.cadenceSpm !== null && r.cadenceSpm >= CADENCE_TREND.minSpm && r.cadenceSpm <= CADENCE_TREND.maxSpm ? [{ date: r.date, value: r.cadenceSpm }] : [],
  );
  const block = easyBlock(values, today);
  if (!block) return null;
  const currentSpm = Math.round(block.last);
  // From the two rounded values, so "168, +4" always starts at 164.
  return { currentSpm, change: currentSpm - Math.round(block.first), runs: block.runs };
}
