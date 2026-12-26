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

/** The part of an exercise log that says whether a note waits for a reply. */
export type NoteLog = Pick<StrengthExerciseLog, "id" | "athleteNote" | "coachReply">;

/** True when the athlete wrote a note and `coachReply` is still empty. */
export function awaitsReply(log: NoteLog | null): boolean {
  return log !== null && log.athleteNote.trim() !== "" && log.coachReply.trim() === "";
}

/** Short, stable fingerprint of a trimmed text (FNV-1a + length), so "seen" maps never store the text itself. */
export function textFingerprint(value: string): string {
  const text = value.trim();
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${text.length.toString(36)}-${h.toString(36)}`;
}

/** Short stable fingerprint of what the athlete wrote (FNV-1a over the trimmed note, base 36). */
export function noteFingerprint(log: Pick<StrengthExerciseLog, "athleteNote">): string {
  return textFingerprint(log.athleteNote);
}

/** What the coach has already looked at, kept locally per device: exercise log id → note fingerprint. */
export type CoachSeenNotes = Readonly<Record<string, string>>;

/** Logs with an athlete note (or skip reason, which is stored in the note) and no coach reply yet. */
export function logsAwaitingReply<T extends NoteLog>(logs: readonly (T | null)[]): T[] {
  return logs.filter((l): l is T => awaitsReply(l));
}

/** Count of notes waiting for a reply; `seen` hides notes the coach opened (an edited note counts again). */
export function countAwaitingReply(logs: readonly (NoteLog | null)[], seen: CoachSeenNotes = {}): number {
  return logsAwaitingReply(logs).filter((l) => seen[l.id] !== noteFingerprint(l)).length;
}

/** The seen map after the coach opened these logs (only notes still waiting for a reply are recorded). */
export function markNotesSeen(seen: CoachSeenNotes, logs: readonly (StrengthExerciseLog | null)[]): CoachSeenNotes {
  const next: Record<string, string> = { ...seen };
  for (const l of logsAwaitingReply(logs)) next[l.id] = noteFingerprint(l);
  return next;
}

/** True when this log has a note waiting for a reply that the coach has not opened yet (or that changed since). */
export function isNoteUnseen(log: StrengthExerciseLog | null, seen: CoachSeenNotes): boolean {
  return log !== null && awaitsReply(log) && seen[log.id] !== noteFingerprint(log);
}

/** Reads the stored seen map; anything malformed (or not an object of strings) becomes an empty map. */
export function parseCoachSeenNotes(raw: string | null): CoachSeenNotes {
  if (raw === null || raw === "") return {};
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value)) if (typeof v === "string") out[k] = v;
  return out;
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

// ---------- program weeks: strip of planned vs done per week (#2228, #2232) ----------

export interface ProgramWeekInput {
  week: number;
  sessions: ReadonlyArray<{ items: readonly SessionItem[] }>;
}

export interface ProgramWeekVolume {
  week: number;
  planned: StrengthVolume;
  done: StrengthVolume;
}

/** Planned and done volume per program week, ordered by week number. One calculation: `weekExecutionSummary`. */
export function tonnageByWeek(weeks: readonly ProgramWeekInput[]): ProgramWeekVolume[] {
  return [...weeks]
    .sort((a, b) => a.week - b.week)
    .map((w) => {
      const s = weekExecutionSummary(w.sessions);
      return { week: w.week, planned: s.planned, done: s.done };
    });
}

/** What the strip shows: kg when any week has a planned load, otherwise sets (bodyweight and band programs). */
export function weekStripUnit(weeks: readonly ProgramWeekVolume[]): "kg" | "sets" {
  return weeks.some((w) => w.planned.tonnageKg > 0) ? "kg" : "sets";
}

/** A week is "lighter" when its planned kg are at most this share of the previous week's. */
export const LIGHTER_WEEK_RATIO = 0.7;

/**
 * Whole-percent drop of planned tonnage for each week flagged as planned lighter (a deload), else null.
 * The first week is never flagged, nor is a week after a 0-kg week. States the plan, not a judgement.
 */
export function lighterWeeks(weeks: readonly ProgramWeekVolume[]): Array<number | null> {
  return weeks.map((w, i) => {
    const prev = i > 0 ? weeks[i - 1]!.planned.tonnageKg : 0;
    const cur = w.planned.tonnageKg;
    if (prev <= 0 || cur > prev * LIGHTER_WEEK_RATIO + 1e-9) return null;
    return Math.round((1 - cur / prev) * 100);
  });
}
