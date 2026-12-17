// Plan follows reality for strength (#2112): a dated strength session that passed without any record gets a
// proposed new day. Pure rules, no AI; the running counterpart is adaptAfterMissed in plan-adapt.ts.
// - missed = planned_on in the last 7 days (before today) and not a single exercise logged;
// - candidates: today, tomorrow, the day after (in that order);
// - a candidate day is skipped when it already holds another strength session, sits next to one (no back-to-back
//   strength days), holds a key run or comes the day before one (key = quality, long run or race, same rule as
//   plan-adapt `isHard`).
import { addDays } from "./calendar";
import { isHard, type AdaptDay } from "./plan-adapt";
import type { StrengthSession } from "./strength";
import type { SessionItem } from "./strength-session";

/** How far back a missed session is still worth moving. */
export const STRENGTH_MISSED_LOOKBACK_DAYS = 7;
/** Candidate days: today and the next two. */
export const STRENGTH_MOVE_WINDOW_DAYS = 3;

export interface StrengthSessionWithItems {
  session: StrengthSession;
  items: readonly SessionItem[];
}

export interface StrengthMoveProposal {
  sessionId: string;
  fromDate: string;
  toDate: string;
}

/** True when anything of the session was recorded (a set, a skip, a note) — then it is not "missed". */
export function sessionHasRecord(items: readonly SessionItem[]): boolean {
  return items.some((i) => i.log !== null);
}

/** The most recent dated session in the look-back window before today with nothing recorded, or null. */
export function missedStrengthSession<T extends StrengthSessionWithItems>(sessions: readonly T[], today: string): T | null {
  const from = addDays(today, -STRENGTH_MISSED_LOOKBACK_DAYS);
  const missed = sessions
    .filter((s) => s.session.plannedOn !== null && s.session.plannedOn >= from && s.session.plannedOn < today)
    .filter((s) => s.items.length > 0 && !sessionHasRecord(s.items))
    .sort((a, b) => (b.session.plannedOn ?? "").localeCompare(a.session.plannedOn ?? ""));
  return missed[0] ?? null;
}

/**
 * Where to move the most recent missed strength session: the first free day from today within
 * {@link STRENGTH_MOVE_WINDOW_DAYS}, or null when there is nothing to move or no good day.
 * `runPlan` = planned running days around today (skipped days are ignored).
 */
export function proposeStrengthMove(
  sessions: readonly StrengthSessionWithItems[],
  runPlan: readonly AdaptDay[],
  today: string,
): StrengthMoveProposal | null {
  const missed = missedStrengthSession(sessions, today);
  if (!missed || missed.session.plannedOn === null) return null;
  // Strength days that count: sessions still ahead (from today) and past ones that were actually done.
  const strengthDays = new Set(
    sessions
      .filter((s) => s.session.id !== missed.session.id && s.session.plannedOn !== null)
      .filter((s) => (s.session.plannedOn ?? "") >= today || sessionHasRecord(s.items))
      .map((s) => s.session.plannedOn as string),
  );
  const keyRunDays = new Set(runPlan.filter((d) => d.status !== "skipped" && isHard(d)).map((d) => d.date));
  for (let i = 0; i < STRENGTH_MOVE_WINDOW_DAYS; i++) {
    const day = addDays(today, i);
    const strengthNear = [addDays(day, -1), day, addDays(day, 1)].some((d) => strengthDays.has(d));
    const keyRunNear = keyRunDays.has(day) || keyRunDays.has(addDays(day, 1));
    if (!strengthNear && !keyRunNear) return { sessionId: missed.session.id, fromDate: missed.session.plannedOn, toDate: day };
  }
  return null;
}
