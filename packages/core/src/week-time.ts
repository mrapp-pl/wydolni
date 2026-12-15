// Weekly training time by kind (issue #2152): running, strength and other training, from journal activities plus the
// strength module's estimated sessions (`strengthLoadActivities`). Pure function; one neutral line in the weekly
// report. Not re-exported from the package index: import from "@wydolni/core/week-time".
import { addDays } from "./calendar";
import { withoutJournalDuplicates } from "./strength-load";
import type { LoadActivity } from "./training-load";

const RUNNING: ReadonlySet<string> = new Set(["run", "trail_run", "treadmill"]);

export interface WeekTimeByKind {
  /** whole minutes per kind; 0 = none that week */
  run: number;
  strength: number;
  other: number;
}

/**
 * Minutes of training in the week starting on `weekStart` (Monday): journal activities by sport (running = run, trail
 * run, treadmill; strength = strength; everything else = other) plus strength-module sessions on days without a journal
 * strength activity (`withoutJournalDuplicates`). Null for a week with no training time at all.
 */
export function weekTimeByKind(
  journal: readonly Pick<LoadActivity, "date" | "sport" | "durationS">[],
  strengthModule: readonly Pick<LoadActivity, "date" | "durationS">[],
  weekStart: string,
): WeekTimeByKind | null {
  const end = addDays(weekStart, 6);
  const inWeek = <T extends { date: string }>(rows: readonly T[]) => rows.filter((r) => r.date >= weekStart && r.date <= end);
  const seconds = { run: 0, strength: 0, other: 0 };
  const valid = (s: number) => (Number.isFinite(s) && s > 0 ? s : 0);
  const week = inWeek(journal);
  for (const a of week) {
    const kind = RUNNING.has(a.sport) ? "run" : a.sport === "strength" ? "strength" : "other";
    seconds[kind] += valid(a.durationS);
  }
  for (const s of withoutJournalDuplicates(inWeek(strengthModule), week)) seconds.strength += valid(s.durationS);
  const out = { run: Math.round(seconds.run / 60), strength: Math.round(seconds.strength / 60), other: Math.round(seconds.other / 60) };
  return out.run + out.strength + out.other > 0 ? out : null;
}
