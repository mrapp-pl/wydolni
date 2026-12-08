// "What could I run now?" — predicted time ranges from the user's own recent runs (pure, no AI).
// Strava-sourced activities are never used (data rules).
import { daysBetween } from "./calendar";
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
