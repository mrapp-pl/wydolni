// Coach execution view: plan vs done per exercise, week summary, notes waiting for a reply.
// Pure functions (plan: docs/plans/strength-training.md §6). Numbers come from strength.ts and strength-session.ts.
import {
  comparePlanVsDone, doneVolume, plannedVolume,
  type PlanVsDone, type StrengthExerciseLog, type StrengthPrescription, type StrengthVolume,
} from "./strength";
import { sessionProgress, type SessionItem } from "./strength-session";

export type ExecutionTone = "pending" | "ok" | "changed" | "skipped";

export interface ExecutionRow {
  prescription: StrengthPrescription;
  log: StrengthExerciseLog | null;
  comparison: PlanVsDone;
  tone: ExecutionTone;
  /** The athlete left a note and the coach has not replied yet. */
  needsReply: boolean;
}

/** True when the athlete wrote a note and `coachReply` is still empty. */
export function awaitsReply(log: StrengthExerciseLog | null): boolean {
  return log !== null && log.athleteNote.trim() !== "" && log.coachReply.trim() === "";
}

function toneOf(c: PlanVsDone): ExecutionTone {
  if (c.status === "as_planned") return "ok";
  if (c.status === "changed" || c.status === "substituted") return "changed";
  if (c.status === "skipped") return "skipped";
  return "pending";
}

/** One row per prescription with the comparison and the tone (green/amber/grey; pending = not started). */
export function executionRows(items: readonly SessionItem[]): ExecutionRow[] {
  return items.map(({ prescription, log }) => {
    const comparison = comparePlanVsDone(prescription, log);
    return { prescription, log, comparison, tone: toneOf(comparison), needsReply: awaitsReply(log) };
  });
}

export interface WeekExecutionSummary {
  sessions: number;
  /** Sessions whose exercises are all finished (see `sessionProgress`). */
  sessionsDone: number;
  planned: StrengthVolume;
  done: StrengthVolume;
  /** Notes waiting for a coach reply. */
  awaitingReply: number;
  /** Exercises skipped or substituted. */
  skipped: number;
  changed: number;
}

/** Summary of the sessions of one week (volume planned = the whole plan, done = ticked sets). */
export function weekExecutionSummary(sessions: ReadonlyArray<{ items: readonly SessionItem[] }>): WeekExecutionSummary {
  const all = sessions.flatMap((s) => s.items);
  const prescriptions = all.map((i) => i.prescription);
  const logs = all.flatMap((i) => (i.log ? [i.log] : []));
  const rows = executionRows(all);
  return {
    sessions: sessions.length,
    sessionsDone: sessions.filter((s) => sessionProgress(s.items).complete).length,
    planned: plannedVolume(prescriptions),
    done: doneVolume(prescriptions, logs),
    awaitingReply: rows.filter((r) => r.needsReply).length,
    skipped: rows.filter((r) => r.tone === "skipped").length,
    changed: rows.filter((r) => r.tone === "changed").length,
  };
}
