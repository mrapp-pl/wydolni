// Strength: the athlete's session screen — which session to show, the set slots of an exercise, status from ticked
// sets, rest after a set and session progress. Pure functions (plan: docs/plans/strength-training.md §6, issue #2000).
// Not re-exported from the package index (bundle budget of content pages): import from "@wydolni/core/strength-session".
import { restTimerSeconds } from "./strength-notation";
import {
  plannedSets,
  type PlannedSet,
  type StrengthExerciseLog,
  type StrengthLogStatus,
  type StrengthPrescription,
  type StrengthSession,
  type StrengthSetLog,
  type StrengthSide,
} from "./strength";

/** One row the athlete ticks: set number (1…) and side (null for bilateral work). */
export interface SetSlot {
  setNo: number;
  side: StrengthSide | null;
  planned: PlannedSet;
}

/** Slots in the order they are done: set 1 left, set 1 right, set 2 left, … (one per set for bilateral work). */
export function setSlots(rx: StrengthPrescription): SetSlot[] {
  const planned = plannedSets(rx);
  const perSet = planned.some((p) => p.side !== null) ? 2 : 1;
  return planned.map((p, i) => ({ setNo: Math.floor(i / perSet) + 1, side: p.side, planned: p }));
}

/** The athlete's log of one slot (null = nothing recorded yet). */
export function slotLog(log: StrengthExerciseLog | null, slot: Pick<SetSlot, "setNo" | "side">): StrengthSetLog | null {
  if (log === null) return null;
  return log.sets.find((s) => s.setNo === slot.setNo && s.side === slot.side) ?? null;
}

/**
 * Exercise status after ticking sets: `done` when every planned slot is ticked, `partial` when some are, null when
 * none are. An exercise without a readable set count is `done` after the first ticked set.
 */
export function statusFromSets(rx: StrengthPrescription, sets: readonly StrengthSetLog[]): Extract<StrengthLogStatus, "done" | "partial"> | null {
  const slots = setSlots(rx);
  const ticked = sets.filter((s) => s.done);
  if (ticked.length === 0) return null;
  if (slots.length === 0) return "done";
  const all = slots.every((slot) => ticked.some((s) => s.setNo === slot.setNo && s.side === slot.side));
  return all ? "done" : "partial";
}

/**
 * Rest timer after a slot, in seconds: between sides after the first side of a unilateral set (when the coach wrote
 * it, e.g. `(30s)150s`), otherwise between sets. Null after the last slot or without a readable rest.
 */
export function restAfterSlot(rx: StrengthPrescription, slot: Pick<SetSlot, "setNo" | "side">): number | null {
  const slots = setSlots(rx);
  const idx = slots.findIndex((s) => s.setNo === slot.setNo && s.side === slot.side);
  if (idx === -1 || idx === slots.length - 1) return null;
  const next = slots[idx + 1];
  const sameSet = next !== undefined && next.setNo === slot.setNo;
  return restTimerSeconds(rx.restText, sameSet);
}

export interface SessionItem {
  prescription: StrengthPrescription;
  log: StrengthExerciseLog | null;
}

/** Is this row something to train? A row the coach opened but has not named yet is not, unless the athlete already logged it. */
export function isTrainable({ prescription, log }: SessionItem): boolean {
  return log !== null || prescription.exercise.trim() !== "";
}

export interface SessionProgress {
  /** Exercises with any record: done, partial, skipped or substituted. */
  touched: number;
  /** Exercises finished: done, skipped or substituted (optional ones count only when touched). */
  finished: number;
  /** Exercises that count towards the total: all non-optional plus optional ones the athlete touched. */
  total: number;
  complete: boolean;
}

function isFinished(log: StrengthExerciseLog | null): boolean {
  return log !== null && (log.status === "done" || log.status === "skipped" || log.status === "substituted");
}

function isTouched(log: StrengthExerciseLog | null): boolean {
  return log !== null && (log.status !== "partial" || log.sets.some((s) => s.done));
}

/** Progress of one session; optional exercises ("only if there is time") never block completion. */
export function sessionProgress(items: readonly SessionItem[]): SessionProgress {
  let touched = 0;
  let finished = 0;
  let total = 0;
  for (const { prescription, log } of items) {
    const t = isTouched(log);
    if (prescription.optional && !t) continue;
    total += 1;
    if (t) touched += 1;
    if (isFinished(log)) finished += 1;
  }
  return { touched, finished, total, complete: total > 0 && finished === total };
}

/** Where the athlete is with a session: nothing logged yet, some exercises logged, or every counted exercise finished. */
export type SessionTodayState = "planned" | "inProgress" | "done";

/** State of a session for the Today card (one action per state: start, continue, see the summary). */
export function sessionTodayState(progress: SessionProgress): SessionTodayState {
  if (progress.complete) return "done";
  return progress.touched > 0 ? "inProgress" : "planned";
}

export interface SessionChoice {
  session: StrengthSession;
  items: readonly SessionItem[];
}

/**
 * The session to open first: one planned for today; otherwise the first unfinished session in program order
 * (week, then position); otherwise the last one. Null when there are no sessions.
 */
export function pickSession<T extends SessionChoice>(sessions: readonly T[], today: string): T | null {
  if (sessions.length === 0) return null;
  const ordered = [...sessions].sort((a, b) => a.session.week - b.session.week || a.session.position - b.session.position);
  const planned = ordered.find((s) => s.session.plannedOn === today);
  if (planned) return planned;
  const open = ordered.find((s) => !sessionProgress(s.items).complete);
  return open ?? ordered[ordered.length - 1] ?? null;
}

/** True when a ticked set matches the plan: every planned number (reps or distance, load, RIR) was done as written. */
export function isAsPlanned(planned: PlannedSet, set: StrengthSetLog): boolean {
  if (!set.done) return false;
  const same = (plan: number | null, done: number | null) => plan === null || done === null || plan === done;
  return same(planned.reps, set.repsDone) && same(planned.distanceM, set.distanceM) && same(planned.loadKg, set.loadKg) && same(planned.rir, set.rir);
}

/** Which of several plans a screen opens: the one with a session today, else the nearest one ahead, else the first. */
export function strengthPlanToOpen(planIds: readonly string[], sessions: readonly { programId: string; plannedOn: string | null }[], today: string): string | null {
  const next = sessions
    .flatMap((s) => (s.plannedOn !== null && s.plannedOn >= today && planIds.includes(s.programId) ? [{ id: s.programId, day: s.plannedOn }] : []))
    .sort((a, b) => a.day.localeCompare(b.day) || planIds.indexOf(a.id) - planIds.indexOf(b.id))[0];
  return next?.id ?? planIds[0] ?? null;
}
