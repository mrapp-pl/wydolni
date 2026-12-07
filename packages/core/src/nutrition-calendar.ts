import { addMonths, isIsoDate, monthGrid, startOfMonth } from "./calendar";
import { addDays, isOpenDay } from "./local-day";
import { type BalanceStatus, dayBalance } from "./meals";

/** What the log knows about one day; `targetKcal` is null when the day target cannot be computed (no profile). */
export interface NutritionDayFacts {
  eatenKcal: number;
  mealCount: number;
  targetKcal: number | null;
  /** did the user log a run or a workout that day (marker only) */
  trained?: boolean;
  /** a planned workout exists for the day (done or not); with `trained` false and a past date it counts as missed */
  trainingPlanned?: boolean;
  weightKg?: number | null;
  /** a sleep entry exists for the day (marker only; no value is shown) */
  sleepLogged?: boolean;
  /** short headline of the planned session (plan-day title), shown in rows and the day sheet */
  plannedTitle?: string | null;
  /** planned distance in metres, when the plan day has one */
  plannedDistanceM?: number | null;
  /** saved races on this day (any status) */
  races?: readonly CalendarRace[];
}

/** A saved race on a calendar day (own data); `status` other than "planned" is shown muted, never hidden. */
export interface CalendarRace {
  name: string;
  distanceM: number | null;
  status: "planned" | "finished" | "dns" | "dnf";
}

export interface NutritionCalendarCell {
  date: string;
  inMonth: boolean;
  logged: boolean;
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
  weightKg: number | null;
  sleepLogged: boolean;
  /** planned session headline (trimmed, null when the plan day has no title) */
  plannedTitle: string | null;
  /** planned distance in metres (null when absent or not a positive number) */
  plannedDistanceM: number | null;
  /** races on this day: planned first, then by longer distance, then by name; empty when none */
  races: CalendarRace[];
}

export type TrainingMarker = "done" | "missed" | "planned";

/** Training marker for a day; `today` decides whether an undone planned workout is still ahead or already missed. */
export function trainingMarker(date: string, facts: Pick<NutritionDayFacts, "trained" | "trainingPlanned"> | undefined, today: string | null): TrainingMarker | null {
  if (facts?.trained === true) return "done";
  if (facts?.trainingPlanned !== true) return null;
  return today !== null && date < today ? "missed" : "planned";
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
  };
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
  const weeks = monthGrid(month).map((week) =>
    week.map((d): NutritionCalendarCell => {
      const f = facts.get(d);
      const inMonth = d >= month && d < next;
      const valid = !!f && f.mealCount > 0 && Number.isFinite(f.eatenKcal) && f.eatenKcal >= 0;
      const target = f && f.targetKcal !== null && Number.isFinite(f.targetKcal) && f.targetKcal > 0 ? f.targetKcal : null;
      const open = isOpenDay(d, today);
      const balance = valid && target !== null && !open ? dayBalance(target, f.eatenKcal) : null;
      const ratio = valid && target !== null ? dayBalance(target, f.eatenKcal).ratio : null;
      if (inMonth && valid) {
        loggedDays += 1;
        if (!open) {
          closedDays += 1;
          kcalSum += f.eatenKcal;
        }
        if (balance?.status === "onTarget") onTargetDays += 1;
      }
      return {
        date: d,
        inMonth,
        logged: valid,
        eatenKcal: valid ? Math.round(f.eatenKcal) : 0,
        targetKcal: target === null ? null : Math.round(target),
        open,
        status: balance?.status ?? null,
        ratio,
        trained: f?.trained === true,
        training: trainingMarker(d, f, today),
        weightKg: f?.weightKg != null && Number.isFinite(f.weightKg) ? f.weightKg : null,
        sleepLogged: f?.sleepLogged === true,
        plannedTitle: f?.plannedTitle?.trim() ? f.plannedTitle.trim() : null,
        plannedDistanceM: f?.plannedDistanceM != null && Number.isFinite(f.plannedDistanceM) && f.plannedDistanceM > 0 ? f.plannedDistanceM : null,
        races: dayRaces(f?.races),
      };
    }),
  );
  return { month, weeks, summary: { loggedDays, onTargetDays, averageKcal: closedDays > 0 ? Math.round(kcalSum / closedDays) : null } };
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
  for (const c of week) {
    if (c.logged) {
      loggedDays += 1;
      if (!c.open) {
        closedDays += 1;
        kcalSum += c.eatenKcal;
      }
      if (c.status === "onTarget") onTargetDays += 1;
    }
    if (c.training === "planned") plannedSessions += 1;
  }
  return { loggedDays, onTargetDays, averageKcal: closedDays > 0 ? Math.round(kcalSum / closedDays) : null, plannedSessions };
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
