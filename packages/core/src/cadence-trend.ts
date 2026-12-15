// Easy-run cadence over a training block (issue #2166): weekly median cadence of easy runs over 8 weeks and the change
// between the first and the last 3 usable weeks. Same easy-run rule and week buckets as the aerobic efficiency trend
// (#2147). Description only — no target cadence, no advice. Import: "@wydolni/core/cadence-trend".
import { addDays, startOfWeek } from "./calendar";
import { EF_TREND, isEasyForEfficiency, type EfficiencyTrendRun } from "./efficiency-factor";

export const CADENCE_TREND = {
  /** plausible running cadence, steps per minute (both feet) */
  minSpm: 120,
  maxSpm: 230,
} as const;

export interface CadenceTrendRun extends Pick<EfficiencyTrendRun, "date" | "durationS" | "rpe" | "unitCategory"> {
  /** average cadence, steps per minute; null when the file had none */
  cadenceSpm: number | null;
}

export interface CadenceTrend {
  /** oldest first; whole steps per minute, null for a week without a usable easy run */
  weeks: { weekStart: string; spm: number | null; runs: number }[];
  /** median of the last 3 usable weeks, whole steps per minute */
  currentSpm: number;
  /** last 3 vs first 3 usable weeks, whole steps per minute (positive = higher cadence) */
  change: number;
}

const median = (v: readonly number[]) => {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Null with fewer than `EF_TREND.minWeeks` weeks that have an easy run (≥ 20 min) with a plausible cadence. */
export function cadenceTrend(runs: readonly CadenceTrendRun[], today: string, weeks: number = EF_TREND.weeks): CadenceTrend | null {
  const firstMonday = addDays(startOfWeek(today), -7 * (weeks - 1));
  const usable = runs.filter(
    (r) =>
      r.date >= firstMonday &&
      r.date <= today &&
      r.durationS >= EF_TREND.minDurationS &&
      r.cadenceSpm !== null &&
      Number.isFinite(r.cadenceSpm) &&
      r.cadenceSpm >= CADENCE_TREND.minSpm &&
      r.cadenceSpm <= CADENCE_TREND.maxSpm &&
      isEasyForEfficiency(r),
  );
  const rows = Array.from({ length: weeks }, (_, i) => {
    const weekStart = addDays(firstMonday, i * 7);
    const end = addDays(weekStart, 6);
    const values = usable.filter((r) => r.date >= weekStart && r.date <= end).map((r) => r.cadenceSpm as number);
    return { weekStart, value: values.length > 0 ? median(values) : null, runs: values.length };
  });
  const valued = rows.filter((w): w is { weekStart: string; value: number; runs: number } => w.value !== null);
  if (valued.length < EF_TREND.minWeeks) return null;
  const n = Math.min(EF_TREND.edgeWeeks, Math.floor(valued.length / 2));
  const first = median(valued.slice(0, n).map((w) => w.value));
  const last = median(valued.slice(-n).map((w) => w.value));
  return {
    weeks: rows.map((w) => ({ weekStart: w.weekStart, spm: w.value === null ? null : Math.round(w.value), runs: w.runs })),
    currentSpm: Math.round(last),
    change: Math.round(last - first),
  };
}
