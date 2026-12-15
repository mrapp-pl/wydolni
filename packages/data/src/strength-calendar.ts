// Strength sessions that have a date (`planned_on`) as calendar facts. Local mode: read from the strength repo.
// Marker only — whether a session is done comes from `sessionProgress` in core (no counting here).

import { sessionProgress } from "@wydolni/core/strength-session";
import type { DatedSession } from "@wydolni/core/strength-weeks";
import type { KeyValueStore } from "./store";
import { createStrengthRepo } from "./strength";

export interface StrengthCalendarDay {
  /** local day `YYYY-MM-DD` */
  day: string;
  /** session label as the coach wrote it (`A`, `B`, …) */
  label: string;
  week: number;
  /** every counted exercise is done, skipped or substituted */
  done: boolean;
}

/** Dated sessions of non-archived programs within `from`…`to` (inclusive), ordered by day. */
export async function strengthCalendarDays(store: KeyValueStore, from: string, to: string): Promise<StrengthCalendarDay[]> {
  const repo = createStrengthRepo(store);
  const out: StrengthCalendarDay[] = [];
  for (const program of await repo.listPrograms()) {
    if (program.status === "archived") continue;
    const loaded = await repo.load(program.id);
    for (const { session, items } of loaded?.sessions ?? []) {
      const day = session.plannedOn;
      if (!day || day < from || day > to) continue;
      out.push({ day, label: session.label, week: session.week, done: sessionProgress(items).complete });
    }
  }
  return out.sort((a, b) => a.day.localeCompare(b.day) || a.week - b.week || a.label.localeCompare(b.label));
}

/** Dated sessions of non-archived programs within `from`…`to` with their items — input for `strengthWeeksTable`. */
export async function strengthDatedSessions(store: KeyValueStore, from: string, to: string): Promise<DatedSession[]> {
  const repo = createStrengthRepo(store);
  const out: DatedSession[] = [];
  for (const program of await repo.listPrograms()) {
    if (program.status === "archived") continue;
    const loaded = await repo.load(program.id);
    for (const { session, items } of loaded?.sessions ?? []) {
      const day = session.plannedOn;
      if (day && day >= from && day <= to) out.push({ plannedOn: day, items });
    }
  }
  return out;
}
