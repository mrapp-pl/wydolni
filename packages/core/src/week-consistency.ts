// Weekly consistency: planned vs done sessions of one training week, in a neutral three-state form.
// Pure rules over the existing plan days (no new data, no AI). Shows what happened, never judges it:
// "missed" is only the name of a state, the UI words it calmly. Wording lives in translation files.

import { addDays, startOfWeek } from "./calendar";
import { type AdaptDay, isLongDay } from "./plan-adapt";

/** done = finished as planned, shifted = finished in a changed form, missed = day passed without it, upcoming = still ahead. */
export type SessionState = "done" | "shifted" | "missed" | "upcoming";

export interface WeekSession {
  id: string;
  date: string;
  state: SessionState;
  isLong: boolean;
}

export type LongRunState = SessionState | "none";

export interface WeekConsistency {
  weekStart: string;
  weekEnd: string;
  planned: number;
  /** done + shifted */
  finished: number;
  counts: Record<SessionState, number>;
  sessions: WeekSession[];
  /** State of the week's long run; "none" when the plan has no long run that week. */
  longRun: LongRunState;
  /** Runs logged on days with no planned session. */
  extraRuns: number;
}

export interface WeekConsistencyInput {
  /** Any date of the reviewed week (Monday–Sunday). */
  weekOf: string;
  /** Today (YYYY-MM-DD, local): planned days before it that are not finished count as "missed". */
  today: string;
  /** Dates of runs logged in the journal (any week; only this week's are used). */
  runDates?: readonly string[];
}

function stateOf(d: AdaptDay, today: string): SessionState {
  if (d.status === "done") return "done";
  if (d.status === "changed") return "shifted";
  if (d.status === "skipped") return "missed";
  return d.date < today ? "missed" : "upcoming";
}

/** Returns null when there is no plan in that week (the UI then shows an empty state). */
export function weekConsistency(days: readonly AdaptDay[], input: WeekConsistencyInput): WeekConsistency | null {
  const weekStart = startOfWeek(input.weekOf);
  const weekEnd = addDays(weekStart, 6);
  const week = days.filter((d) => d.date >= weekStart && d.date <= weekEnd).sort((a, b) => a.date.localeCompare(b.date));
  if (week.length === 0) return null;
  const counts: Record<SessionState, number> = { done: 0, shifted: 0, missed: 0, upcoming: 0 };
  const sessions = week.map((d): WeekSession => {
    const state = stateOf(d, input.today);
    counts[state] += 1;
    return { id: d.id, date: d.date, state, isLong: isLongDay(d) };
  });
  const long = sessions.filter((s) => s.isLong);
  // One long run is expected; if several are planned, the week counts as kept only when none is missed.
  const longRun: LongRunState =
    long.length === 0
      ? "none"
      : long.some((s) => s.state === "missed")
        ? "missed"
        : long.some((s) => s.state === "upcoming")
          ? "upcoming"
          : long.some((s) => s.state === "shifted")
            ? "shifted"
            : "done";
  const plannedDates = new Set(week.map((d) => d.date));
  const extraDates = new Set((input.runDates ?? []).filter((r) => r >= weekStart && r <= weekEnd && !plannedDates.has(r)));
  return {
    weekStart,
    weekEnd,
    planned: week.length,
    finished: counts.done + counts.shifted,
    counts,
    sessions,
    longRun,
    extraRuns: extraDates.size,
  };
}

/** Translation key suffix for the one-sentence summary: pick by what is most useful to say. */
export type WeekSentenceKind = "allUpcoming" | "allDone" | "withLong" | "plain";

export function weekSentenceKind(w: WeekConsistency): WeekSentenceKind {
  if (w.finished === 0 && w.counts.missed === 0) return "allUpcoming";
  if (w.finished === w.planned) return "allDone";
  if (w.longRun === "done" || w.longRun === "shifted") return "withLong";
  return "plain";
}
