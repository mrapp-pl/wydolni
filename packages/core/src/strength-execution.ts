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

/** Short stable fingerprint of what the athlete wrote (FNV-1a over the trimmed note, base 36). */
export function noteFingerprint(log: Pick<StrengthExerciseLog, "athleteNote">): string {
  const text = log.athleteNote.trim();
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${text.length.toString(36)}-${h.toString(36)}`;
}

/** What the coach has already looked at, kept locally per device: exercise log id → note fingerprint. */
export type CoachSeenNotes = Readonly<Record<string, string>>;

/** Logs with an athlete note (or skip reason, which is stored in the note) and no coach reply yet. */
export function logsAwaitingReply(logs: readonly (StrengthExerciseLog | null)[]): StrengthExerciseLog[] {
  return logs.filter((l): l is StrengthExerciseLog => awaitsReply(l));
}

/** Count of notes waiting for a reply; `seen` hides notes the coach opened (an edited note counts again). */
export function countAwaitingReply(logs: readonly (StrengthExerciseLog | null)[], seen: CoachSeenNotes = {}): number {
  return logsAwaitingReply(logs).filter((l) => seen[l.id] !== noteFingerprint(l)).length;
}

/** The seen map after the coach opened these logs (only notes still waiting for a reply are recorded). */
export function markNotesSeen(seen: CoachSeenNotes, logs: readonly (StrengthExerciseLog | null)[]): CoachSeenNotes {
  const next: Record<string, string> = { ...seen };
  for (const l of logsAwaitingReply(logs)) next[l.id] = noteFingerprint(l);
  return next;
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

export interface WeekTonnage {
  week: number;
  plannedKg: number;
  doneKg: number;
  /** Planned and done sets from the same summary (#2232) — the strip shows these for programs without loads. */
  plannedSets: number;
  doneSets: number;
}

/**
 * Tonnage per program week (#2225): planned and done Σ reps × kg from `weekExecutionSummary`, so the strip and the week
 * summary can never disagree. Weeks in program order; weeks without any planned or done load are kept (deload, cardio).
 */
export function tonnageByWeek(sessions: ReadonlyArray<{ session: { week: number }; items: readonly SessionItem[] }>): WeekTonnage[] {
  const weeks = [...new Set(sessions.map((s) => s.session.week))].sort((a, b) => a - b);
  return weeks.map((week) => {
    const summary = weekExecutionSummary(sessions.filter((s) => s.session.week === week));
    return {
      week,
      plannedKg: summary.planned.tonnageKg,
      doneKg: summary.done.tonnageKg,
      plannedSets: summary.planned.sets,
      doneSets: summary.done.sets,
    };
  });
}

/**
 * What the week strip shows (#2232): kg when any week has a planned load, otherwise sets (bodyweight or band programs
 * have no tonnage). `null` when there is nothing to show (one week, or no planned or done volume at all).
 */
export function weekStripMode(rows: readonly WeekTonnage[]): "kg" | "sets" | null {
  if (rows.length < 2) return null;
  if (rows.some((r) => r.plannedKg > 0)) return "kg";
  return rows.some((r) => r.plannedSets > 0 || r.doneSets > 0) ? "sets" : null;
}
