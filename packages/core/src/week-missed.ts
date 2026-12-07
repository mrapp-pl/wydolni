// "Missed or moved" list for the weekly report: sessions of the current training week that passed without an entry,
// each with the suggested next step from `adaptAfterMissed` (move to a free day, or let go). Pure rules over existing
// plan days — no new data, no AI. Wording lives in translation files; this only returns codes and numbers.

import { addDays, startOfWeek } from "./calendar";
import { type AdaptDay, adaptAfterMissed } from "./plan-adapt";

export type MissedAction = "move" | "skip";

export interface MissedSession {
  id: string;
  date: string;
  distanceKm: number;
  durationS: number;
  /** Suggested step: move to `toDate`, or let the session go. */
  action: MissedAction;
  toDate: string | null;
  reason: "missedMove" | "missedDrop" | "missedEasy";
}

export interface WeekMissedInput {
  /** Today (YYYY-MM-DD, local). Only planned days of today's week that are before today can be missed. */
  today: string;
  /** Dates with a run logged in the journal: such a day is not missed even when the plan day was not ticked. */
  doneDates?: readonly string[];
}

/** Empty list = the week matches the plan so far (the UI hides the section). */
export function weekMissed(days: readonly AdaptDay[], input: WeekMissedInput): MissedSession[] {
  const monday = startOfWeek(input.today);
  const week = days.filter((d) => d.date >= monday && d.date <= addDays(monday, 6));
  const byId = new Map(week.map((d) => [d.id, d]));
  const out: MissedSession[] = [];
  for (const c of adaptAfterMissed(week, { today: input.today, doneDates: input.doneDates ?? [] })) {
    const d = byId.get(c.id);
    if (!d || (c.action !== "move" && c.action !== "skip")) continue;
    if (c.reason !== "missedMove" && c.reason !== "missedDrop" && c.reason !== "missedEasy") continue;
    out.push({
      id: c.id,
      date: c.date,
      distanceKm: Math.round(d.distanceKm * 10) / 10,
      durationS: d.durationS,
      action: c.action,
      toDate: c.action === "move" ? c.toDate : null,
      reason: c.reason,
    });
  }
  return out;
}

export type MissedSentenceKind = "move" | "skip" | "moveTime" | "time";

/** Which sentence of `goals.trends.missed.*` describes the session (distance or time based, move or let go). Web and phone share it. */
export function missedSentenceKind(m: Pick<MissedSession, "distanceKm" | "toDate">): MissedSentenceKind {
  if (m.distanceKm > 0) return m.toDate ? "move" : "skip";
  return m.toDate ? "moveTime" : "time";
}

/** Dates on which the journal holds a real run (distance or time above zero) — those days are never "missed". */
export function loggedRunDates(runs: readonly { date: string; distanceKm: number; durationS: number }[]): string[] {
  return runs.filter((r) => r.distanceKm > 0 || r.durationS > 0).map((r) => r.date);
}
