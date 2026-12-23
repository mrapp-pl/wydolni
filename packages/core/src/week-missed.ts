// "Missed or moved" list for the weekly report: sessions of the current training week that passed without an entry,
// each with the suggested next step from `adaptAfterMissed` (move to a free day, or let go). Pure rules over existing
// plan days — no new data, no AI. Wording lives in translation files; this only returns codes and numbers.

import { addDays, startOfWeek } from "./calendar";
import { type AdaptChange, type AdaptDay, adaptAfterMissed, isHard, missedDayFinder, type MissedInput, missedInWeek } from "./plan-adapt";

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
  // All days: a race or a full start of the next week also decides whether a session can be moved.
  for (const c of adaptAfterMissed(days, { today: input.today, doneDates: input.doneDates ?? [] })) {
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

export interface MissedSuggestion {
  id: string;
  date: string;
  /** The nearest sensible free day; null = the week can go on without the session. */
  toDate: string | null;
  /** A race is close, so nothing is moved. */
  raceWeek: boolean;
}

/**
 * One suggestion for the sessions missed this week: the key session first, otherwise the most recent one (an easy run
 * may stand next to a hard day). `answeredOn` is the day the runner last answered: sessions from before that day are
 * settled and never come back. Null = nothing to ask about.
 */
export function missedSuggestion(plan: readonly AdaptDay[], input: MissedInput & { answeredOn?: string | null }): MissedSuggestion | null {
  const open = missedInWeek(plan, input).filter((d) => !input.answeredOn || d.date >= input.answeredOn);
  const session = open.find(isHard) ?? open.at(-1);
  if (!session) return null;
  const days = missedDayFinder(plan, input);
  return { id: session.id, date: session.date, toDate: days.find(session), raceWeek: days.raceWeek };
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

export interface MoveOption {
  date: string;
  /** `adjacent-hard`: the day before or after is a quality session, long run or race (done, or still planned). */
  flag: "ok" | "adjacent-hard";
}

/**
 * Days of the current week (today through Sunday) to which a missed session could be moved, `ok` days first, then by
 * date. A day with a planned session or race is never offered. When every free day is next to a hard day they are all
 * returned flagged `adjacent-hard` — the option is not hidden, the UI decides how to word it. Empty = no free day left.
 * Does not change what `weekMissed` suggests; it only lists the alternatives.
 */
export function moveOptions(days: readonly AdaptDay[], input: { today: string; doneDates?: readonly string[] }): MoveOption[] {
  return freeDays(days, input, input.today);
}

/** Free days from `from` through the Sunday of its week; `from` is today or a day after it. */
function freeDays(days: readonly AdaptDay[], input: { today: string; doneDates?: readonly string[] }, from: string): MoveOption[] {
  const done = new Set(input.doneDates ?? []);
  const sunday = addDays(startOfWeek(from), 6);
  const occupied = new Map<string, AdaptDay>();
  for (const d of days) if (d.status !== "skipped" && d.date >= input.today) occupied.set(d.date, d);
  // Past days count as hard only when the hard session was really done (a missed one did not tire the runner).
  const pastHard = new Set(days.filter((d) => d.date < input.today && (d.status === "done" || d.status === "changed" || done.has(d.date)) && isHard(d)).map((d) => d.date));
  const hardOn = (date: string) => {
    if (date < input.today) return pastHard.has(date);
    const d = occupied.get(date);
    return d !== undefined && isHard(d);
  };
  const out: MoveOption[] = [];
  for (let date = from; date <= sunday; date = addDays(date, 1)) {
    if (occupied.has(date)) continue;
    out.push({ date, flag: hardOn(addDays(date, -1)) || hardOn(addDays(date, 1)) ? "adjacent-hard" : "ok" });
  }
  return [...out.filter((o) => o.flag === "ok"), ...out.filter((o) => o.flag === "adjacent-hard")];
}

/**
 * The change applied when the runner picks `toDate` from `moveOptions` for a missed session: the same `move` the automatic
 * proposal would produce, so web and phone save it through the existing apply path. `null` when the date is not an offered
 * option (a day with a session, a past day or next week) — the UI never builds such a change by hand.
 */
export function chosenMoveChange(missedId: string, missedDate: string, toDate: string, options: readonly MoveOption[]): AdaptChange | null {
  if (!options.some((o) => o.date === toDate)) return null;
  return { id: missedId, date: missedDate, action: "move", toDate, reason: "missedMove" };
}

/**
 * Days to which a planned, not-yet-done session could be moved by choice: free days of the session's own week, from today
 * on — so a session of a later week can be arranged ahead as well.
 * Same rules as `moveOptions`, but the moved session itself leaves its old day, so that day does not count as
 * neighbouring and is not offered; and only a hard session (quality, long run or race) is flagged `adjacent-hard`
 * — an easy run next to a hard day is fine. Empty for a session that is not planned or is in the past.
 */
export function plannedMoveOptions(days: readonly AdaptDay[], input: { id: string; today: string; doneDates?: readonly string[] }): MoveOption[] {
  const moving = days.find((d) => d.id === input.id);
  if (!moving || moving.status !== "planned" || moving.date < input.today) return [];
  const monday = startOfWeek(moving.date);
  const rest = days.filter((d) => d.id !== input.id);
  const options = freeDays(rest, input, monday > input.today ? monday : input.today);
  const withoutOwnDay = options.filter((o) => o.date !== moving.date);
  const hard = isHard(moving);
  // `moveOptions` flags next to any hard day; an easy session only cares about nothing — and a hard one about hard neighbours.
  const flagged = withoutOwnDay.map((o): MoveOption => ({ date: o.date, flag: hard ? o.flag : "ok" }));
  return [...flagged.filter((o) => o.flag === "ok"), ...flagged.filter((o) => o.flag === "adjacent-hard")];
}

/** The `move` applied when the runner picks `toDate` for a planned session; `null` when the date is not an offered option. */
export function plannedMoveChange(id: string, fromDate: string, toDate: string, options: readonly MoveOption[]): AdaptChange | null {
  if (!options.some((o) => o.date === toDate)) return null;
  return { id, date: fromDate, action: "move", toDate, reason: "plannedMove" };
}
