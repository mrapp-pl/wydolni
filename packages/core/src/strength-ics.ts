// Strength sessions with a planned date as all-day calendar events, for the plan week .ics download (issue #2097).
// Pure: loading sessions lives in packages/data, the file itself in ical.ts. Notation is formatted with the same
// helpers as the athlete screen; nothing is counted here.
import type { ICalEvent } from "./ical";
import { isAccessoryLabel } from "./strength-accessory";
import { formatLoad, formatPrescription } from "./strength-notation";
import type { StrengthPrescription } from "./strength";

export interface StrengthIcsSession {
  sessionId: string;
  /** local day `YYYY-MM-DD` (`plannedOn`) */
  day: string | null;
  label: string;
  programTitle: string;
  prescriptions: readonly StrengthPrescription[];
}

export interface StrengthIcsLabels {
  /** e.g. `Siłownia: Trening A · 6 ćwiczeń` */
  summary: (label: string, exerciseCount: number) => string;
}

/** One line per exercise: `Hip thrust — 3 × 8+8 · RIR 2 · 2011 · przerwa 150 s · 40 kg`. */
export function strengthExerciseLine(rx: StrengthPrescription): string {
  const parts = [formatPrescription({ repsText: rx.repsText, sets: rx.sets, rir: rx.rir, tempo: rx.tempo, restText: rx.restText }), formatLoad(rx.loadText)]
    .map((p) => p.trim())
    .filter((p) => p !== "");
  return parts.length === 0 ? rx.exercise.trim() : `${rx.exercise.trim()} — ${parts.join(" · ")}`;
}

/** Calendar event of a dated session; null for undated sessions, the accessory block and sessions without exercises. */
export function strengthSessionEvent(s: StrengthIcsSession, labels: StrengthIcsLabels): ICalEvent | null {
  if (s.day === null || !/^\d{4}-\d{2}-\d{2}$/.test(s.day) || isAccessoryLabel(s.label)) return null;
  const exercises = [...s.prescriptions].filter((rx) => rx.exercise.trim() !== "").sort((a, b) => a.position - b.position);
  if (exercises.length === 0) return null;
  const title = s.programTitle.trim();
  const lines = exercises.map(strengthExerciseLine);
  return {
    uid: `strength-${s.sessionId}`,
    summary: labels.summary(s.label.trim(), exercises.length),
    date: s.day,
    description: (title === "" ? lines : [title, ...lines]).join("\n"),
  };
}

/** Events of sessions inside `from`…`to` (inclusive), ordered by day then label. */
export function strengthRangeEvents(sessions: readonly StrengthIcsSession[], range: { from: string; to: string }, labels: StrengthIcsLabels): ICalEvent[] {
  return [...sessions]
    .filter((s) => s.day !== null && s.day >= range.from && s.day <= range.to)
    .sort((a, b) => (a.day ?? "").localeCompare(b.day ?? "") || a.label.localeCompare(b.label))
    .map((s) => strengthSessionEvent(s, labels))
    .filter((e): e is ICalEvent => e !== null);
}
