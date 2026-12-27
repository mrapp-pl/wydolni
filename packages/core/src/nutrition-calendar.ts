import { addMonths, isIsoDate, monthGrid, startOfMonth } from "./calendar";
import { addDays, isOpenDay } from "./local-day";
import { FUEL_CHECK_KINDS, fuelCheck } from "./fuel-check";
import { type BalanceStatus, type DayKind, dayBalance } from "./meals";
import { CARBS_G_PER_KG } from "./nutrition";
import type { DaySignalVsUsual } from "./signal-baseline";
import type { TrainingKind } from "./week-time";

/** What the log knows about one day; `targetKcal` is null when the day target cannot be computed (no profile). */
export interface NutritionDayFacts {
  eatenKcal: number;
  mealCount: number;
  targetKcal: number | null;
  /** did the user log a run or a workout that day (marker only) */
  trained?: boolean;
  /** a planned workout exists for the day (done or not); with `trained` false and a past date it counts as missed */
  trainingPlanned?: boolean;
  /** the same day split by kind of training (run, strength, other): what was planned and what was done */
  sessions?: readonly DaySessionFact[];
  weightKg?: number | null;
  /** a sleep entry exists for the day (marker only; no value is shown) */
  sleepLogged?: boolean;
  /** short headline of the planned session (plan-day title), shown in rows and the day sheet */
  plannedTitle?: string | null;
  /** planned distance in metres, when the plan day has one */
  plannedDistanceM?: number | null;
  /** saved races on this day (any status) */
  races?: readonly CalendarRace[];
  /** key day (quality, long run, race) with logged food: did carbohydrates reach the lower bound; omit/null for other days */
  keyDayCarbs?: KeyDayCarbs | null;
  /** the day's logged wellness values next to the user's usual (`dayVsUsual`); empty or absent when not enough history */
  usual?: readonly DaySignalVsUsual[];
  /** race-week carbohydrate reminder for the day (`raceWeekCarbs`); omit/null for other days */
  raceWeekCarbs?: RaceWeekCarbs | null;
}

/** Shortest saved race (metres) that gets a race-week carbohydrate reminder: the half marathon (rounded down a little for 21 km entries). */
export const RACE_WEEK_CARBS_MIN_DISTANCE_M = 21_000;
/** The reminder covers this many days before the race (1 = the day before). */
export const RACE_WEEK_CARBS_DAYS = 3;

/** "Race week: carbs first" reminder of one day: how many days before the race and the carbohydrate range for the day (g). */
export interface RaceWeekCarbs {
  daysBefore: number;
  carbsRangeG: { min: number; max: number };
  raceName: string;
}

/**
 * Race-week carbohydrate reminder for `date`: the 1-3 days before the nearest saved, still planned race of a half
 * marathon or longer. The range is the loading range (8-10 g/kg) of the reference body weight the day target already
 * uses (`referenceWeightKg`), rounded to 10 g. Null when there is no such race, on the race day itself (the race marker
 * is enough) or when the weight is unknown. Training guidance only.
 */
export function raceWeekCarbs(
  date: string,
  races: readonly { date: string; name: string; distanceM: number | null; status: CalendarRace["status"] }[],
  referenceWeightKg: number | null,
): RaceWeekCarbs | null {
  if (!isIsoDate(date) || referenceWeightKg === null || !Number.isFinite(referenceWeightKg) || referenceWeightKg <= 0) return null;
  let best: RaceWeekCarbs | null = null;
  for (const r of races) {
    if (r.status !== "planned" || !isIsoDate(r.date) || r.name.trim() === "") continue;
    if (r.distanceM === null || !Number.isFinite(r.distanceM) || r.distanceM < RACE_WEEK_CARBS_MIN_DISTANCE_M) continue;
    let daysBefore = 0;
    for (let i = 1; i <= RACE_WEEK_CARBS_DAYS; i += 1) if (addDays(date, i) === r.date) daysBefore = i;
    if (daysBefore === 0 || (best !== null && best.daysBefore <= daysBefore)) continue;
    const perKg = CARBS_G_PER_KG.loading;
    const round10 = (n: number) => Math.round(n / 10) * 10;
    best = { daysBefore, carbsRangeG: { min: round10(perKg.min * referenceWeightKg), max: round10(perKg.max * referenceWeightKg) }, raceName: r.name.trim() };
  }
  return best;
}

/** Carbohydrate check of a key day: reached the lower bound of the day's range (`met`) or not (`low`). */
export type KeyDayCarbs = "met" | "low";

/** A saved race on a calendar day (own data); `status` other than "planned" is shown muted, never hidden. */
export interface CalendarRace {
  name: string;
  distanceM: number | null;
  status: "planned" | "finished" | "dns" | "dnf";
}

/** A logged day with intake below this share of the day target (and few meals) is shown as "probably partly logged". */
export const PARTIAL_DAY_MAX_RATIO = 0.5;
/** ...and only when at most this many meals were logged (three or more meals are taken as a complete log of a light day). */
export const PARTIAL_DAY_MAX_MEALS = 2;

export type DayCompleteness = "empty" | "partial" | "likely";

/**
 * How complete the log of one day probably is: nothing logged = "empty"; a finished day with a known target, intake
 * below `PARTIAL_DAY_MAX_RATIO` of it and at most `PARTIAL_DAY_MAX_MEALS` meals = "partial"; everything else
 * (no target, today still open, many meals) = "likely". A guess for wording only: never judges the user.
 */
export function dayCompleteness(day: { logged: boolean; open: boolean; mealCount: number; ratio: number | null }): DayCompleteness {
  if (!day.logged) return "empty";
  if (day.open || day.ratio === null) return "likely";
  return day.ratio < PARTIAL_DAY_MAX_RATIO && day.mealCount <= PARTIAL_DAY_MAX_MEALS ? "partial" : "likely";
}

export interface NutritionCalendarCell {
  date: string;
  inMonth: boolean;
  logged: boolean;
  /** empty / partial / likely complete, see `dayCompleteness` */
  completeness: DayCompleteness;
  eatenKcal: number;
  targetKcal: number | null;
  /** today: still being logged, so no status is given and the day stays out of the month summary averages */
  open: boolean;
  /** null when nothing was logged, there is no target, or the day is still open (today) */
  status: BalanceStatus | null;
  /** eaten / target, null when there is no target */
  ratio: number | null;
  trained: boolean;
  /** done = trained, missed = planned in the past and not done, planned = planned today or later, null = no plan */
  training: TrainingMarker | null;
  /** one mark per kind of training that was planned or done, run first; absent when the day has none */
  sessions?: DaySessionMark[];
  weightKg: number | null;
  sleepLogged: boolean;
  /** the day's wellness values vs the user's usual; only present when there is something to show */
  usual?: DaySignalVsUsual[];
  /** planned session headline (trimmed, null when the plan day has no title) */
  plannedTitle: string | null;
  /** planned distance in metres (null when absent or not a positive number) */
  plannedDistanceM: number | null;
  /** races on this day: planned first, then by longer distance, then by name; empty when none */
  races: CalendarRace[];
  /** closed key day with logged food and a target; null for every other day (also today, which is still open) */
  keyDayCarbs: KeyDayCarbs | null;
  /** 1-3 days before a saved half marathon or longer, on days that are not already a logged key day; null otherwise */
  raceWeekCarbs: RaceWeekCarbs | null;
}

export type TrainingMarker = "done" | "missed" | "planned";

/** Training marker for a day; `today` decides whether an undone planned workout is still ahead or already missed. */
export function trainingMarker(date: string, facts: Pick<NutritionDayFacts, "trained" | "trainingPlanned"> | undefined, today: string | null): TrainingMarker | null {
  if (facts?.trained === true) return "done";
  if (facts?.trainingPlanned !== true) return null;
  return today !== null && date < today ? "missed" : "planned";
}

/** One kind of training on a day: was it in the plan, was it done. */
export interface DaySessionFact {
  kind: TrainingKind;
  planned: boolean;
  done: boolean;
}

export interface DaySessionMark {
  kind: TrainingKind;
  state: TrainingMarker;
}

const KIND_ORDER = ["run", "strength", "other"] as const satisfies readonly TrainingKind[];

/** At most one mark per kind, in a fixed order; any done session of a kind marks the kind as done. */
export function daySessionMarks(date: string, sessions: readonly DaySessionFact[] | undefined, today: string | null): DaySessionMark[] {
  if (!sessions) return [];
  return KIND_ORDER.flatMap((kind) => {
    const own = sessions.filter((s) => s.kind === kind);
    const state = trainingMarker(date, { trained: own.some((s) => s.done), trainingPlanned: own.some((s) => s.planned) }, today);
    return state ? [{ kind, state }] : [];
  });
}

/** Clean the races of one day: drop nameless ones, keep a finite positive distance, order planned first. */
export function dayRaces(races: readonly CalendarRace[] | undefined): CalendarRace[] {
  if (!races) return [];
  return races
    .map((r): CalendarRace => ({ name: r.name.trim(), distanceM: Number.isFinite(r.distanceM) && (r.distanceM as number) > 0 ? (r.distanceM as number) : null, status: r.status }))
    .filter((r) => r.name !== "")
    .sort((a, b) => Number(b.status === "planned") - Number(a.status === "planned") || (b.distanceM ?? 0) - (a.distanceM ?? 0) || a.name.localeCompare(b.name, "pl"));
}

export interface NutritionCalendarMonth {
  /** first day of the month (YYYY-MM-01) */
  month: string;
  weeks: NutritionCalendarCell[][];
  summary: {
    loggedDays: number;
    onTargetDays: number;
    /** mean eaten kcal over logged days that are finished (today is left out), rounded; null when none */
    averageKcal: number | null;
    /** closed key days of the month with a carbohydrate check; null `met` count shown only when `total` > 0 */
    keyDays: KeyDayCarbsCount;
    /** logged days of the month that look partly logged (they are still inside the average) */
    partialDays: number;
  };
}

export interface KeyDayCarbsCount {
  met: number;
  total: number;
}

/**
 * Month grid (Monday-first full weeks) with one cell per date: eaten vs target, status and markers.
 * Pure: the caller supplies per-day facts (resolved target, summed meals); days outside `facts` are "not logged".
 * A day with a non-finite or negative value is treated as not logged rather than shown as 0 kcal.
 */
export function nutritionCalendarMonth(date: string, facts: ReadonlyMap<string, NutritionDayFacts>, today: string | null = null): NutritionCalendarMonth {
  if (!isIsoDate(date)) throw new Error(`Invalid date: ${date}`);
  const month = startOfMonth(date);
  const next = addMonths(month, 1);
  let loggedDays = 0;
  let onTargetDays = 0;
  let kcalSum = 0;
  let closedDays = 0;
  let keyMet = 0;
  let keyTotal = 0;
  let partialDays = 0;
  const weeks = monthGrid(month).map((week) =>
    week.map((d): NutritionCalendarCell => {
      const f = facts.get(d);
      const inMonth = d >= month && d < next;
      const valid = !!f && f.mealCount > 0 && Number.isFinite(f.eatenKcal) && f.eatenKcal >= 0;
      const target = f && f.targetKcal !== null && Number.isFinite(f.targetKcal) && f.targetKcal > 0 ? f.targetKcal : null;
      const open = isOpenDay(d, today);
      const balance = valid && target !== null && !open ? dayBalance(target, f.eatenKcal) : null;
      const ratio = valid && target !== null ? dayBalance(target, f.eatenKcal).ratio : null;
      const completeness = dayCompleteness({ logged: valid, open, mealCount: f?.mealCount ?? 0, ratio });
      if (inMonth && valid) {
        loggedDays += 1;
        if (completeness === "partial") partialDays += 1;
        if (!open) {
          closedDays += 1;
          kcalSum += f.eatenKcal;
        }
        if (balance?.status === "onTarget") onTargetDays += 1;
      }
      const keyDayCarbs = valid && !open && (f.keyDayCarbs === "met" || f.keyDayCarbs === "low") ? f.keyDayCarbs : null;
      if (inMonth && keyDayCarbs !== null) {
        keyTotal += 1;
        if (keyDayCarbs === "met") keyMet += 1;
      }
      const sessions = daySessionMarks(d, f?.sessions, today);
      return {
        date: d,
        inMonth,
        logged: valid,
        completeness,
        eatenKcal: valid ? Math.round(f.eatenKcal) : 0,
        targetKcal: target === null ? null : Math.round(target),
        open,
        status: balance?.status ?? null,
        ratio,
        trained: f?.trained === true,
        training: trainingMarker(d, f, today),
        ...(sessions.length > 0 ? { sessions } : {}),
        weightKg: f?.weightKg != null && Number.isFinite(f.weightKg) ? f.weightKg : null,
        sleepLogged: f?.sleepLogged === true,
        plannedTitle: f?.plannedTitle?.trim() ? f.plannedTitle.trim() : null,
        plannedDistanceM: f?.plannedDistanceM != null && Number.isFinite(f.plannedDistanceM) && f.plannedDistanceM > 0 ? f.plannedDistanceM : null,
        races: dayRaces(f?.races),
        keyDayCarbs,
        raceWeekCarbs: keyDayCarbs === null && f?.raceWeekCarbs ? f.raceWeekCarbs : null,
        ...(f?.usual && f.usual.length > 0 ? { usual: [...f.usual] } : {}),
      };
    }),
  );
  return { month, weeks, summary: { loggedDays, onTargetDays, averageKcal: closedDays > 0 ? Math.round(kcalSum / closedDays) : null, partialDays, keyDays: { met: keyMet, total: keyTotal } } };
}

/** The Monday-first week row of a month grid that contains `date`, or null when the grid does not include it. */
export function calendarWeekOf(month: NutritionCalendarMonth, date: string): NutritionCalendarCell[] | null {
  return month.weeks.find((w) => w.some((c) => c.date === date)) ?? null;
}

/** Same numbers as the month summary, for the seven days of the visible week only (today stays out of the average). */
export interface NutritionCalendarWeekSummary {
  loggedDays: number;
  onTargetDays: number;
  averageKcal: number | null;
  /** logged days of the week that look partly logged */
  partialDays: number;
  /** days of the week with a planned session that is not done yet */
  plannedSessions: number;
}

/** Summary of the visible week row: counts only the cells passed in, whatever month they belong to. */
export function calendarWeekSummary(week: readonly NutritionCalendarCell[]): NutritionCalendarWeekSummary {
  let loggedDays = 0;
  let onTargetDays = 0;
  let kcalSum = 0;
  let closedDays = 0;
  let plannedSessions = 0;
  let partialDays = 0;
  for (const c of week) {
    if (c.logged) {
      loggedDays += 1;
      if (c.completeness === "partial") partialDays += 1;
      if (!c.open) {
        closedDays += 1;
        kcalSum += c.eatenKcal;
      }
      if (c.status === "onTarget") onTargetDays += 1;
    }
    if (c.training === "planned") plannedSessions += 1;
  }
  return { loggedDays, onTargetDays, averageKcal: closedDays > 0 ? Math.round(kcalSum / closedDays) : null, partialDays, plannedSessions };
}

/** Width of the per-day kcal bar as a 0..1 fraction of the day target (capped at 1; 0 when there is no target or nothing logged). */
export function kcalBarFraction(cell: Pick<NutritionCalendarCell, "logged" | "ratio">): number {
  if (!cell.logged || cell.ratio === null || !Number.isFinite(cell.ratio) || cell.ratio <= 0) return 0;
  return Math.min(1, Math.round(cell.ratio * 100) / 100);
}

export type CalendarGridKey = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Home" | "End" | "PageUp" | "PageDown";

/** Date a keyboard move lands on in a Monday-first month grid (arrows ±1/±7 days, Home/End = week edges, PageUp/Down = ±1 month). */
export function calendarGridMove(date: string, key: CalendarGridKey): string {
  if (!isIsoDate(date)) throw new Error(`Invalid date: ${date}`);
  const shift = (n: number) => addDays(date, n);
  switch (key) {
    case "ArrowLeft":
      return shift(-1);
    case "ArrowRight":
      return shift(1);
    case "ArrowUp":
      return shift(-7);
    case "ArrowDown":
      return shift(7);
    case "Home":
    case "End": {
      const dow = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
      return shift(key === "Home" ? -dow : 6 - dow);
    }
    case "PageUp":
    case "PageDown": {
      const dir = key === "PageUp" ? -1 : 1;
      const moved = addMonths(startOfMonth(date), dir);
      const [y, m] = moved.split("-").map(Number);
      const last = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
      return `${moved.slice(0, 8)}${String(Math.min(Number(date.slice(8)), last)).padStart(2, "0")}`;
    }
  }
}

/**
 * Carbohydrate check for the calendar: only key days (quality, long run, race) with logged food get a result,
 * using the same rule as the weekly fuel check (reaching 80% of the lower bound counts as met). Everything else is null.
 */
export function keyDayCarbsStatus(day: string, kind: DayKind | null, logged: { kcal: number; carbsG: number | null } | null, carbsMinG: number | null): KeyDayCarbs | null {
  if (kind === null || !FUEL_CHECK_KINDS.includes(kind) || logged === null || carbsMinG === null || !Number.isFinite(carbsMinG) || carbsMinG <= 0) return null;
  const row = fuelCheck([{ day, kind, logged: { kcal: logged.kcal, carbsG: logged.carbsG, proteinG: null }, target: { carbsMinG, proteinG: 0 } }]).days[0];
  if (!row || row.carbs.status === "unknown") return null;
  return row.carbs.status === "ok" ? "met" : "low";
}

/** Shape that repeats the status colour in a month cell (colour is never the only signal); the words live in the cell label. */
export const STATUS_MARK = { onTarget: "✓", under: "↓", over: "↑" } as const;

/** Mark of a logged, closed day; none for an open (today) or unlogged day, so unlogged days never read as a miss. */
export function statusMark(c: Pick<NutritionCalendarCell, "logged" | "open" | "status">): string {
  return c.logged && !c.open && c.status ? STATUS_MARK[c.status] : "";
}
