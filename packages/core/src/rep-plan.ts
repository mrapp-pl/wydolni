// Planned repetitions against the recorded ones: how many, how many in the planned pace range, which was the fastest and
// how long the rests were. Facts only — no grade and no forecast. The plan side comes from `workoutFromPlanDay` (the same
// steps the watch gets), the recorded side from `detectIntervals`. Import: "@wydolni/core/rep-plan".

import type { IntervalAnalysis } from "./activity-analysis";
import { WORK_SPECS } from "./generator";
import { zonePace } from "./paces";
import { PACE_TOLERANCE_S, type PlanDayWorkoutInput, workoutFromPlanDay, type WorkoutRepeat } from "./workout";

/** A recorded repetition counts as a planned one when its length is within this fraction of the plan. */
export const REP_SIZE_TOLERANCE = 0.2;

export interface PlannedReps {
  count: number;
  /** length of one repetition: exactly one of the two is set */
  distanceM: number | null;
  durationS: number | null;
  /** planned pace range, s/km; null = no pace target (e.g. no zones in the profile) */
  pace: { fastS: number; slowS: number } | null;
  /** planned rest: by time, by distance, or neither (open) */
  restS: number | null;
  restM: number | null;
}

/**
 * The repetitions of a planned day; null when it has no repeated block with a measurable work step. The pace range is the
 * one the plan shows for the zone: the paces saved with the day, otherwise those of the 10 km pace. Race paces are a
 * single number there, so for them it is the target sent to the watch.
 */
export function plannedReps(input: Omit<PlanDayWorkoutInput, "target">): PlannedReps | null {
  const block = workoutFromPlanDay({ ...input, target: "pace" })?.steps.find((s): s is WorkoutRepeat => s.kind === "repeat" && s.count >= 2);
  const work = block?.steps.find((s) => s.intensity === "active");
  if (!block || !work || work.duration.type === "open") return null;
  const rest = block.steps.find((s) => s !== work)?.duration;
  const zone = input.unitCode ? WORK_SPECS[input.unitCode]?.zone : null;
  const target = work.target.type === "pace" ? work.target : null;
  // The watch gets the middle of the range ± a few seconds; the range with the same middle is the one the plan shows.
  const ranges = [...Object.values(input.paces ?? {}), ...(zone && input.t10k ? [zonePace(input.t10k, zone)] : [])];
  const shown = ranges.find((r) => target !== null && Math.round((r.fast + r.slow) / 2 - PACE_TOLERANCE_S) === target.fastSecPerKm);
  const [fastS, slowS] = shown ? [Math.round(shown.fast), Math.round(shown.slow)] : [0, 0];
  return {
    count: block.count,
    distanceM: work.duration.type === "distance" ? work.duration.meters : null,
    durationS: work.duration.type === "time" ? work.duration.seconds : null,
    pace: target === null ? null : slowS > fastS ? { fastS, slowS } : { fastS: target.fastSecPerKm, slowS: target.slowSecPerKm },
    restS: rest?.type === "time" ? rest.seconds : null,
    restM: rest?.type === "distance" ? rest.meters : null,
  };
}

export interface RepComparison {
  planned: number;
  /** recorded repetitions of the planned length */
  done: number;
  /** against the planned pace range; null without a pace target or without a usable distance (treadmill) */
  pace: { fastS: number; slowS: number; inRange: number; faster: number; slower: number } | null;
  /** number (from 1) of the single fastest repetition; null when unknown or tied */
  fastest: number | null;
  /** average recorded rest between the repetitions next to the planned one, in the plan's unit; null when unknown */
  rest: { unit: "s" | "m"; done: number; planned: number } | null;
}

const near = (value: number, planned: number) => Math.abs(value - planned) <= planned * REP_SIZE_TOLERANCE;
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Null when nothing recorded looks like the planned repetitions (another workout was done). */
export function compareReps(plan: PlannedReps, recorded: Pick<IntervalAnalysis, "reps" | "rests">): RepComparison | null {
  const reps = recorded.reps.filter((r) => (plan.durationS !== null ? near(r.durationS, plan.durationS) : r.distanceM > 0 && near(r.distanceM, plan.distanceM ?? 0)));
  if (reps.length < 2) return null;
  const paces = reps.map((r) => Math.round(r.paceSPerKm));
  const known = paces.every((p) => p > 0);
  const best = Math.min(...paces);
  const range = plan.pace;
  const last = reps.at(-1)!.index;
  const ids = new Set(reps.map((r) => r.index));
  const rests = recorded.rests.filter((r) => ids.has(r.afterRep) && r.afterRep !== last && r.durationS > 0);
  const restMeters = rests.map((r) => r.distanceM).filter((m) => m > 0);
  return {
    planned: plan.count,
    done: reps.length,
    pace:
      range && known
        ? {
            ...range,
            inRange: paces.filter((p) => p >= range.fastS && p <= range.slowS).length,
            faster: paces.filter((p) => p < range.fastS).length,
            slower: paces.filter((p) => p > range.slowS).length,
          }
        : null,
    fastest: known && paces.filter((p) => p === best).length === 1 ? paces.indexOf(best) + 1 : null,
    rest:
      plan.restS !== null && rests.length > 0
        ? { unit: "s", done: Math.round(mean(rests.map((r) => r.durationS))), planned: plan.restS }
        : plan.restM !== null && restMeters.length > 0
          ? { unit: "m", done: Math.round(mean(restMeters) / 10) * 10, planned: plan.restM }
          : null,
  };
}
