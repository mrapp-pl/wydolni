// The panel's Today screen answers one question: what do I do today? (#2316)
// Two pure decisions made in one place, so the screen cannot say two different things:
// - `todayAdvice`: the one sentence of advice and which other suggestions stay quiet next to it,
// - `todayActions`: the one primary button from the time of day and what is still open; the rest goes behind "Więcej".
// Nothing here stores data or judges the user: a missing entry only means that a button is offered.

import { PLAN_MATCH_TOLERANCE } from "./plan-match";
import { EVENING_HOUR } from "./plan-tomorrow";
import type { Readiness } from "./readiness";

// ---- advice ----

/** Today's running session: `rest` = a free day inside a plan, `none` = no plan this week. */
export type TodaySession = "planned" | "race" | "done" | "rest" | "none";

export interface SessionRow {
  status: "planned" | "done" | "changed" | "skipped";
  race: boolean;
  /** id of the plan row; runs point at it (`LoggedRuns.planDayIds`) */
  id?: string;
  /** planned distance; 0 or missing when the session has none */
  plannedKm?: number;
}

/** Today's runs in the journal. */
export interface LoggedRuns {
  count: number;
  distanceKm: number;
  /** the plan row of every run linked to one */
  planDayIds: readonly string[];
}

/** State of the day from today's plan rows. With several sessions the one still open decides; skipped rows are a free day. */
export function todaySession(rows: readonly SessionRow[], weekHasPlan: boolean): TodaySession {
  const open = rows.filter((r) => r.status === "planned");
  if (open.some((r) => r.race)) return "race";
  if (open.length > 0) return "planned";
  if (rows.some((r) => r.status !== "skipped")) return "done";
  return rows.length > 0 || weekHasPlan ? "rest" : "none";
}

/**
 * Is there a run in today's journal that no plan row accounts for yet? After the morning run of a two-run day the
 * afternoon session is still ahead, not waiting to be confirmed, also when that run was recorded in parts:
 * - a run linked to a session that is not open today (done, or of another day) does not count,
 * - one run without a link may stand behind each done row that has no linked run (ticked by hand),
 * - more runs than that are parts of the done sessions as long as together they are no longer than those sessions.
 */
export function hasOpenRunLog(rows: readonly SessionRow[], runs: LoggedRuns | undefined): boolean {
  if (!runs) return false;
  const done = rows.filter((r) => r.status === "done" || r.status === "changed");
  const open = rows.filter((r) => r.status === "planned");
  if (open.length === 0) return runs.count > done.length;
  if (runs.planDayIds.some((id) => open.some((r) => r.id === id))) return true;
  const unlinkedRows = done.filter((r) => r.id === undefined || !runs.planDayIds.includes(r.id)).length;
  if (runs.count - runs.planDayIds.length <= unlinkedRows) return false;
  if (done.length === 0 || done.some((r) => !r.plannedKm)) return true;
  return runs.distanceKm > done.reduce((sum, r) => sum + (r.plannedKm ?? 0), 0) * (1 + PLAN_MATCH_TOLERANCE);
}

/**
 * Which of today's rows the logged run belongs to; null = none of them. Rows of one day come in no fixed order, so "the
 * first one" may be the session still ahead. An open row only when `hasOpenRunLog` says a run stands behind it.
 */
export function loggedRunRowId(rows: readonly (SessionRow & { id: string })[], runs: LoggedRuns | undefined): string | null {
  if (!runs) return null;
  const open = rows.filter((r) => r.status === "planned");
  if (open.length > 0 && hasOpenRunLog(rows, runs)) return (open.find((r) => runs.planDayIds.includes(r.id)) ?? open[0]!).id;
  const over = rows.filter((r) => r.status === "done" || r.status === "changed");
  return (over.find((r) => runs.planDayIds.includes(r.id)) ?? over[0] ?? rows.find((r) => r.status === "skipped"))?.id ?? null;
}

export type AdviceContext = TodaySession | "long" | "changing";

export interface TodayAdviceInput {
  /** today's readiness; null = no entry today or no health consent */
  readiness: Pick<Readiness, "verdict" | "confidence"> | null;
  session: TodaySession;
  /** a run in today's journal not tied to a done row (`hasOpenRunLog`): the session is behind the user, only not marked yet */
  runLogged?: boolean;
  /** today's open session is a long run */
  longRun?: boolean;
  /** a card on this screen proposes an easier plan (return after a break, shorter week) */
  easierPlanProposed?: boolean;
  /** a card on this screen asks about a missed session (it may offer today) */
  missedAsked?: boolean;
  /** a strength session is planned today and not done, so a day without a run is not a free day */
  strengthPlanned?: boolean;
  /** another training was finished today (strength, a ride): a day without a run is then behind the user, not free */
  trainingDone?: boolean;
  /** today's session or its note comes from a coach */
  fromCoach?: boolean;
}

export interface TodayAdvice {
  /** which sentence to show: verdict × what the day holds; null = no readiness today */
  sentence: { verdict: Readiness["verdict"]; context: AdviceContext } | null;
  /** the session is the coach's: changing it is worth a word to them */
  tellCoach: boolean;
  /** proposals that ease the plan may show */
  planProposals: boolean;
  /** a missed session may be offered for today (never with lower readiness; another day is fine) */
  moveToToday: boolean;
  /** "10 minutes instead" and "Nie chce mi się" may be offered */
  shortRun: boolean;
  reluctance: boolean;
  /** last week's hint ("keep it up", "consider an easier week") may speak */
  lookBackHint: boolean;
}

/**
 * One order of priority: today's body signals, then a proposal that eases the plan, then the plan as written,
 * then look-backs. A lower voice never contradicts a higher one:
 * - rest: no proposals that move a session, no short run, no "Nie chce mi się" (its answer can be "do the full session"),
 * - easy: a missed session is offered for another day, not for today; the short run stays, "Nie chce mi się" does not,
 * - normal: only states that signals are usual when a card proposes an easier plan (`changing`), and does not call a
 *   free day "as planned" when a missed session may move to it,
 * - any verdict silences last week's hint, which counts from older data.
 */
export function todayAdvice({ readiness, session: planned, runLogged = false, longRun = false, easierPlanProposed = false, missedAsked = false, strengthPlanned = false, trainingDone = false, fromCoach = false }: TodayAdviceInput): TodayAdvice {
  const verdict = readiness?.verdict ?? null;
  const session = runLogged ? "done" : planned;
  const open = session === "planned";
  const lower = verdict === "easy" || verdict === "rest";
  let context: AdviceContext = session;
  // Moving or shortening a long run needs a baseline to stand on; the phone's `longRunDayHint` follows the same rule (tested together).
  if (open && lower && longRun && readiness?.confidence === "ok") context = "long";
  if (open && verdict === "normal" && easierPlanProposed) context = "changing";
  if (session === "rest" && trainingDone) context = "done";
  else if (session === "rest" && (strengthPlanned || (verdict === "normal" && missedAsked))) context = "none";
  return {
    sentence: verdict === null ? null : { verdict, context },
    tellCoach: open && lower && fromCoach,
    planProposals: verdict !== "rest",
    moveToToday: !lower,
    shortRun: open && verdict !== "rest",
    reluctance: open && !lower,
    lookBackHint: verdict === null,
  };
}

// ---- actions ----

/** `confirm` mark the session done · `adjust` change today's plan · `race` open today's race · `strength` · `meal` · `weight` · `workout` add a run */
export type TodayActionKind = "race" | "confirm" | "adjust" | "strength" | "meal" | "weight" | "workout";

/** From this hour breakfast is no longer the first thing to offer. */
export const MORNING_END_HOUR = 11;
/** Logged meals on this many of the last 7 days = the user keeps a food diary. */
export const FOOD_HABIT_DAYS = 3;
/** Weigh-in is offered once a week at most, and only to people who weigh themselves. */
export const WEIGH_IN = { everyDays: 7, forgetAfterDays: 35, minEntries: 2 } as const;

export interface TodayActionsInput {
  /** Warsaw hour (0–23); null = not known yet, treated as the middle of the day */
  hour: number | null;
  running: boolean;
  session: TodaySession;
  /** a run in today's journal not tied to a done row (`hasOpenRunLog`) */
  runLogged: boolean;
  verdict: Readiness["verdict"] | null;
  /** a plan with days ahead, so "I don't feel 100%" has something to change */
  hasPlan: boolean;
  strength: "planned" | "done" | "none";
  /** null = food is off or without consent */
  food: { keepsDiary: boolean; mealTypes: readonly string[] } | null;
  weighInDue: boolean;
}

export interface TodayActions {
  primary: TodayActionKind | null;
  more: TodayActionKind[];
}

/** Is a weekly weigh-in due? Never for someone who does not weigh themselves or stopped more than a month ago. */
export function weighInDue(daysSince: readonly number[]): boolean {
  const recent = daysSince.filter((d) => d >= 0 && d <= WEIGH_IN.forgetAfterDays);
  return recent.length >= WEIGH_IN.minEntries && Math.min(...recent) >= WEIGH_IN.everyDays;
}

/** Is the meal of this part of the day still open? Morning: anything; midday: lunch; evening: dinner. */
function mealOpen(types: readonly string[], hour: number): boolean {
  if (hour < MORNING_END_HOUR) return types.length === 0;
  if (hour < EVENING_HOUR) return !types.some((m) => m === "lunch" || m === "dinner");
  return !types.includes("dinner");
}

/** The one primary action and the rest in a fixed order. `primary` is null when the day is complete. */
export function todayActions(input: TodayActionsInput): TodayActions {
  const { session, runLogged, verdict, strength, food } = input;
  const hour = input.hour ?? 12;
  const running = input.running;
  const planned = running && session === "planned";
  const meal = food !== null && mealOpen(food.mealTypes, hour);
  // Someone without a run or strength plan opens the panel for food; others are offered it only if they keep a diary.
  const mealWanted = meal && (food.keepsDiary || (!running && strength === "none"));

  const primary: TodayActionKind | null =
    running && session === "race" ? "race"
    : planned && runLogged ? "confirm"
    : planned && verdict === "rest" ? "adjust"
    : mealWanted && hour < MORNING_END_HOUR ? "meal"
    : planned ? "confirm"
    : strength === "planned" && verdict !== "rest" ? "strength"
    : mealWanted ? "meal"
    : input.weighInDue && hour < MORNING_END_HOUR ? "weight"
    : running && session === "none" && !runLogged && verdict !== "rest" ? "workout"
    : null;

  const available: [TodayActionKind, boolean][] = [
    ["race", running && session === "race"],
    ["confirm", running && (session === "planned" || session === "race")],
    ["strength", strength === "planned"],
    ["meal", food !== null],
    ["workout", running],
    ["adjust", running && input.hasPlan],
  ];
  return { primary, more: available.filter(([kind, on]) => on && kind !== primary).map(([kind]) => kind) };
}
