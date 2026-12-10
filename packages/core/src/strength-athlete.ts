// Athlete-side helpers for the strength session screen (plan: docs/plans/strength-training.md §6). Pure functions.
import { restTimerSeconds } from "./strength-notation";
import { comparePlanVsDone, plannedSets, type PlannedSet, type StrengthExerciseLog, type StrengthPrescription, type StrengthSession, type StrengthSide } from "./strength";

export interface SessionWithItems {
  session: StrengthSession;
  items: ReadonlyArray<{ prescription: StrengthPrescription; log: StrengthExerciseLog | null }>;
}

/** Which session to open: planned for `today`, else the first one with something still pending, else the first. */
export function pickSessionId(sessions: readonly SessionWithItems[], today: string): string | null {
  const byDate = sessions.find((s) => s.session.plannedOn === today);
  if (byDate) return byDate.session.id;
  const pending = sessions.find((s) => s.items.some((i) => !i.prescription.optional && comparePlanVsDone(i.prescription, i.log).status === "pending"));
  return (pending ?? sessions[0])?.session.id ?? null;
}

/** One planned set with its 1-based number (a unilateral set has two entries, left then right, sharing the number). */
export interface NumberedSet extends PlannedSet {
  setNo: number;
}

export function numberedSets(rx: StrengthPrescription): NumberedSet[] {
  const planned = plannedSets(rx);
  const perSet = planned.some((p) => p.side !== null) ? 2 : 1;
  return planned.map((p, i) => ({ ...p, setNo: Math.floor(i / perSet) + 1 }));
}

/** Values stored by the one-tap "zgodnie z planem": the planned numbers (so history has real loads). */
export function asPlannedLog(set: NumberedSet): { set_no: number; side: StrengthSide | null; reps_done: number | null; distance_m: number | null; load_kg: number | null; rir: number | null; done: true } {
  return { set_no: set.setNo, side: set.side, reps_done: set.reps, distance_m: set.distanceM, load_kg: set.loadKg, rir: set.rir, done: true };
}

/** Rest timer length after finishing a set: between sides after the first side of a unilateral set, otherwise between sets. */
export function restAfter(rx: StrengthPrescription, set: NumberedSet): number | null {
  return restTimerSeconds(rx.restText, set.side === "left");
}

export const LOAD_STEP_KG = 2.5;

/** Stepper: clamps at 0 and snaps to `step` so repeated taps never produce 22.500000001. */
export function stepValue(current: number | null, delta: number, fallback: number, max = 1000): number {
  const base = current ?? fallback;
  const next = Math.round((base + delta) * 100) / 100;
  return Math.min(max, Math.max(0, next));
}

/** Remaining whole seconds of a rest that ends at `endsAtMs` (never negative). */
export function restRemainingS(endsAtMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil((endsAtMs - nowMs) / 1000));
}

export function formatClockS(totalS: number): string {
  const m = Math.floor(totalS / 60);
  const s = totalS % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
