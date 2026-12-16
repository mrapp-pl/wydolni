// "What could I run now?" — predicted time ranges from the user's own recent runs (pure, no AI).
// Strava-sourced activities are never used (data rules).
import { addDays, daysBetween } from "./calendar";
import { predictRace, type TimeRange } from "./predict";
import { type RecordActivity } from "./records";
import { isRunLike } from "./activity-model";

export const PREDICTION_TARGETS = [
  { id: "5k", km: 5 },
  { id: "10k", km: 10 },
  { id: "hm", km: 21.0975 },
  { id: "marathon", km: 42.195 },
] as const;
export type PredictionTargetId = (typeof PREDICTION_TARGETS)[number]["id"];

/** Only runs from this window count as "current form". */
export const PREDICTION_WINDOW_DAYS = 56;
/** Runs shorter than this say little about race fitness. */
export const PREDICTION_MIN_BASE_KM = 3;
/** Beyond this target/base distance ratio no prediction is shown (e.g. a marathon from a 5 k). */
export const PREDICTION_MAX_RATIO = 4.5;

export type PredictionConfidence = "high" | "medium" | "low";

export interface FormPrediction {
  target: PredictionTargetId;
  targetKm: number;
  range: TimeRange;
  confidence: PredictionConfidence;
  base: { activityId: string; date: string; distanceM: number; durationS: number };
}

/**
 * For every standard distance picks the recent run that predicts it best (fastest projected midpoint) and returns a
 * range plus a confidence label. Confidence drops with the effort's age and with how far the target is from the
 * base distance; targets more than `PREDICTION_MAX_RATIO` times the base distance are omitted.
 */
export function formPredictions(activities: readonly RecordActivity[], today: string): FormPrediction[] {
  const runs = activities.filter((a) => {
    if (a.source === "strava" || !isRunLike(a.sport) || a.sport === "walk" || a.sport === "hike") return false;
    if (!(a.distance_m !== null && a.distance_m >= PREDICTION_MIN_BASE_KM * 1000) || !(a.duration_s !== null && a.duration_s > 0)) return false;
    const age = daysBetween(a.local_date, today);
    return age >= 0 && age <= PREDICTION_WINDOW_DAYS;
  });
  const out: FormPrediction[] = [];
  for (const t of PREDICTION_TARGETS) {
    let best: { p: FormPrediction; mid: number } | null = null;
    for (const a of runs) {
      const baseKm = a.distance_m! / 1000;
      const ratio = t.km / baseKm;
      if (ratio > PREDICTION_MAX_RATIO) continue;
      const pred = predictRace(a.duration_s!, baseKm, t.km);
      if (!pred) continue;
      const age = daysBetween(a.local_date, today);
      const confidence: PredictionConfidence = ratio <= 2.2 && age <= 28 ? "high" : ratio <= 3.2 && age <= 42 ? "medium" : "low";
      const mid = (pred.range.fast + pred.range.slow) / 2;
      if (!best || mid < best.mid) {
        best = {
          mid,
          p: {
            target: t.id,
            targetKm: t.km,
            range: { fast: Math.round(pred.range.fast), slow: Math.round(pred.range.slow) },
            confidence,
            base: { activityId: a.id, date: a.local_date, distanceM: a.distance_m!, durationS: a.duration_s! },
          },
        };
      }
    }
    if (best) out.push(best.p);
  }
  return out;
}

/** One run as the trend needs it (journal rows already filtered to running sports). */
export interface TrendRun {
  date: string;
  distanceKm: number;
  durationS: number;
  /** `strava` = never used */
  source?: string | null;
}

export const PREDICTION_TREND = {
  /** points, two weeks apart, ending today: 7 points span 12 weeks */
  points: 7,
  stepDays: 14,
  /** fewer points with a prediction than this → no chart */
  minPoints: 4,
  targets: ["5k", "10k"] as const,
} as const;

export type TrendTargetId = (typeof PREDICTION_TREND.targets)[number];

export interface PredictionTrendPoint {
  date: string;
  /** midpoint of the predicted range in whole seconds per target; null when that point had no run to base it on */
  seconds: Record<TrendTargetId, number | null>;
}

export interface PredictionTrend {
  points: PredictionTrendPoint[];
  /** per target: first and last known value (for the sentence); null when fewer than `minPoints` points have a value */
  change: Record<TrendTargetId, { from: number; to: number; points: number } | null>;
}

/**
 * Predicted 5 km / 10 km time over the last 12 weeks: at every point (two weeks apart, ending today) the same
 * prediction as "What could I run now?" (`formPredictions`), computed only from runs up to that point within its
 * own 8-week window — a later run never changes an earlier point. Null when no target has `minPoints` values.
 */
export function predictionTrend(runs: readonly TrendRun[], today: string, rules: typeof PREDICTION_TREND = PREDICTION_TREND): PredictionTrend | null {
  const activities: RecordActivity[] = runs.map((r, i) => ({
    id: `r${i}`,
    local_date: r.date,
    started_at: `${r.date}T12:00:00Z`,
    sport: "run",
    distance_m: Number.isFinite(r.distanceKm) ? r.distanceKm * 1000 : null,
    duration_s: Number.isFinite(r.durationS) ? r.durationS : null,
    source: r.source ?? null,
  }));
  const points: PredictionTrendPoint[] = [];
  for (let k = rules.points - 1; k >= 0; k--) {
    const date = addDays(today, -k * rules.stepDays);
    const preds = formPredictions(activities, date);
    const seconds = {} as Record<TrendTargetId, number | null>;
    for (const target of rules.targets) {
      const p = preds.find((x) => x.target === target);
      seconds[target] = p ? Math.round((p.range.fast + p.range.slow) / 2) : null;
    }
    points.push({ date, seconds });
  }
  const change = {} as PredictionTrend["change"];
  for (const target of rules.targets) {
    const known = points.map((p) => p.seconds[target]).filter((s): s is number => s !== null);
    const first = known[0];
    const last = known[known.length - 1];
    change[target] = known.length >= rules.minPoints && first !== undefined && last !== undefined ? { from: first, to: last, points: known.length } : null;
  }
  return rules.targets.some((t) => change[t] !== null) ? { points, change } : null;
}
