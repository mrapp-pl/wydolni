// Weekly training time by kind (#2152): running, strength and other training from the journal plus the strength
// module's sessions. One neutral line in the weekly report. Import: "@wydolni/core/week-time".

import { addDays } from "./calendar";
import { type StrengthLoadRow, withoutJournalDuplicates } from "./strength-load";
import type { LoadActivity } from "./training-load";

/** Running only: a walk or a hike is "other" here (unlike `isRunLike`). */
const RUNNING: ReadonlySet<string> = new Set(["run", "trail_run", "treadmill"]);

export type TrainingKind = "run" | "strength" | "other";

/** Kind of a journal activity by its sport (walks and hikes are "other"). */
export function trainingKindOf(sport: string): TrainingKind {
  return RUNNING.has(sport) ? "run" : sport === "strength" ? "strength" : "other";
}

/**
 * Whole minutes per kind in the week starting on `weekStart`, in a fixed order, only kinds that occurred. A strength
 * session logged both in the journal and in the module counts once (`withoutJournalDuplicates`). Null when fewer than
 * two kinds occurred: with one kind there is no balance to show and its time is already on the screen.
 */
export function weekTimeByKind(
  journal: readonly Pick<LoadActivity, "date" | "sport" | "durationS">[],
  strengthModule: readonly Pick<StrengthLoadRow, "date" | "durationS" | "otherDay">[],
  weekStart: string,
): { kind: TrainingKind; minutes: number }[] | null {
  const end = addDays(weekStart, 6);
  const valid = (r: { date: string; durationS: number }) => r.date >= weekStart && r.date <= end && Number.isFinite(r.durationS) && r.durationS > 0;
  const seconds: Record<TrainingKind, number> = { run: 0, strength: 0, other: 0 };
  const week = journal.filter(valid);
  // The whole journal: a session planned on Sunday may have been recorded on Monday.
  const recorded = journal.filter((a) => Number.isFinite(a.durationS) && a.durationS > 0);
  for (const a of week) seconds[trainingKindOf(a.sport)] += a.durationS;
  for (const s of withoutJournalDuplicates(strengthModule, recorded).filter(valid)) seconds.strength += s.durationS;
  const kinds = (["run", "strength", "other"] as const).map((kind) => ({ kind, minutes: Math.round(seconds[kind] / 60) })).filter((k) => k.minutes > 0);
  return kinds.length >= 2 ? kinds : null;
}
