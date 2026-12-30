"use client";

// Dane pulpitu z magazynu lokalnego i ich przeliczenie na „modele kafli”. Liczenie wyłącznie przez @wydolni/core;
// ten plik tylko wybiera, co pokazać dla danego trybu i zgód, i skleja podpisy.

import { addDays, dayRange, daysBetween, weekDates } from "@wydolni/core/calendar";
import { consentScopedDays, type GrantedConsents } from "@wydolni/core/consent-scope";
import { energyPicture } from "@wydolni/core/goal-plan";
import { dailyGoalProgress, weeklyKmProgress } from "@wydolni/core/goals";
import { HABIT_DEFAULTS } from "@wydolni/core/habits";
import { carbsTargetLabel, dayBalance } from "@wydolni/core/meals";
import { formatKm, weekNumbers, type WeekNumbers } from "@wydolni/core/plan-week";
import { formatDuration } from "@wydolni/core/time";
import { FOOD_HABIT_DAYS } from "@wydolni/core/today-focus";
import { isRecapWindow, SHIELD_EVERY_WEEKS, weekRecap, streakExplainer, streakShieldNote, streakSummary, weekRecovery, weekStreak, weightChangeKg as weekWeightChange, type RecapDay, type WeekRecap } from "@wydolni/core/week-recap";
import { GOAL_KIND_DB, raceTargetS, userTypeFrom } from "@wydolni/data/goals";
import { trainedDates } from "@wydolni/data/calendar-training";
import { createNutritionRepo } from "@wydolni/data/nutrition";
import { catalogCodeFromId, planDayKm, type PlanDayRow } from "@wydolni/data/plan";
import { isLongDay } from "@wydolni/core/plan-adapt";
import type { UserType } from "@wydolni/data/profile";
import type { Domain } from "@wydolni/ui-tokens";
import { streakExplainText, t, tp } from "@wydolni/ui-tokens/i18n";
import { loadGoals, weightGoalView, type GoalsData } from "@/components/goals/model";
import { dateLong } from "@/components/goals/ui";
import { FOOD_DATA_HREF, WELLNESS_HREF } from "@/components/nutrition/focus-link";
import { fmt } from "@/components/nutrition/format";
import { loadAthlete, repos, type Athlete } from "@/components/plan/data";
import { toStored } from "@/components/plan/PlanView";
import { daysTo } from "@/components/plan/race-logic";
import { getStore } from "@/lib/data";
import type { DayData, DayModel } from "@/components/nutrition/model";
import type { IconName } from "@/components/ui/Icon";

import { LAST_HARD_SESSION_DAYS, lastHardSession, type LastHardSession } from "@wydolni/core/last-hard-session";

export interface DashboardData {
  userType: UserType;
  goals: GoalsData;
  athlete: Athlete;
  /** siedem dat bieżącego tygodnia (od poniedziałku) */
  week: string[];
  /** dni planu w bieżącym tygodniu */
  days: PlanDayRow[];
  /** plan days from today for 4 weeks (the evening "Jutro" line, #2196) */
  upcomingDays: PlanDayRow[];
  /** km i czas z aktywności dzień po dniu */
  executed: { date: string; distanceKm: number; durationS: number; count: number; planDayIds: string[] }[];
  /** dates of this week with any finished training, also without running (as in the food calendar) */
  trainedDates: string[];
  /** poprzedni tydzień: plan i wykonanie (do karty „Ostatni tydzień”) */
  lastWeek: { days: PlanDayRow[]; executed: { date: string; distanceKm: number; durationS: number }[] };
  /** km z tygodnia przed poprzednim (porównanie) */
  weekBeforeKm: number;
  /** dni z bieganiem (seria tygodni): ostatnie 26 tygodni, a przy dłuższej serii cały dziennik */
  activeDates: string[];
  /** run time per day over the last 26 weeks (input for the readiness load signal) */
  loadDays: { date: string; durationS: number }[];
  /** the latest long or hard session of the last 4 days (readiness card line); absent when there was none */
  lastHard?: LastHardSession | null;
  /** czy jest jakikolwiek plan od dziś na 4 tygodnie (bez niego pulpit proponuje pierwszy plan) */
  hasUpcomingPlan: boolean;
  /** days with a logged meal in the last 30 days, today included (food habit, "is this a new account"); null = could not be read */
  mealDays: string[] | null;
}

/** Weeks of the journal read for Today. */
const HISTORY_WEEKS = 26;

/**
 * Days with a run, for the streak of weeks. The rest of the journal is read only for a streak that fills the weeks
 * already read. The limit is lower by the weeks that earn a shield: an empty week near the start of the half year may be
 * forgiven by a shield earned in weeks not read yet.
 */
async function streakDates(recent: string[], from: string, today: string): Promise<string[]> {
  const { weeks, shieldsUsed } = streakSummary(recent, today);
  if (weeks + shieldsUsed < HISTORY_WEEKS - SHIELD_EVERY_WEEKS) return recent;
  const older = await repos().plan.executed("1970-01-01", addDays(from, -1)).catch(() => []);
  return [...older.map((e) => e.date), ...recent];
}

/** How far back a food diary counts as "in use" for the first steps. */
const MEAL_LOOKBACK_DAYS = 30;

export async function loadDashboard(today: string): Promise<DashboardData> {
  const r = repos();
  const week = weekDates(today);
  const lastStart = addDays(week[0]!, -7);
  const [goals, athlete, days, executed, lastDays, history, upcoming, meals, trained, sessions] = await Promise.all([
    loadGoals(today),
    loadAthlete(today),
    r.plan.listRange(week[0]!, week[6]!),
    r.plan.executed(week[0]!, week[6]!),
    r.plan.listRange(lastStart, addDays(lastStart, 6)),
    r.plan.executed(addDays(week[0]!, -HISTORY_WEEKS * 7), addDays(lastStart, 6)),
    r.plan.listRange(today, addDays(today, 27)),
    createNutritionRepo(getStore()).mealsBetween(addDays(today, -MEAL_LOOKBACK_DAYS), today).catch(() => null),
    trainedDates(getStore(), week[0]!, week[6]!),
    r.plan.recentSessions(addDays(today, -LAST_HARD_SESSION_DAYS - 1), today).catch(() => []),
  ]);
  const lastExecuted = history.filter((e) => e.date >= lastStart);
  const weekBeforeKm = history.filter((e) => e.date >= addDays(lastStart, -7) && e.date < lastStart).reduce((s, e) => s + e.distanceKm, 0);
  return {
    userType: userTypeFrom(athlete.profile),
    goals,
    athlete,
    week,
    days,
    executed,
    trainedDates: trained,
    lastWeek: { days: lastDays, executed: lastExecuted },
    weekBeforeKm,
    activeDates: await streakDates([...history, ...executed].map((e) => e.date), addDays(week[0]!, -HISTORY_WEEKS * 7), today),
    loadDays: [...history, ...executed].map((e) => ({ date: e.date, durationS: e.durationS })),
    lastHard: lastHardSession(sessions, new Date()),
    hasUpcomingPlan: upcoming.length > 0,
    upcomingDays: upcoming,
    mealDays: meals && [...new Set(meals.map((m) => m.day))],
  };
}

export const runs = (type: UserType) => type !== "lifestyle";
export const lifestyle = (type: UserType) => type !== "runner";

/** Tydzień w liczbach (plan bez pominiętych vs km z aktywności). */
export function weekSummary(data: DashboardData): WeekNumbers {
  return weekNumbers(
    data.days.map((d) => ({ ...toStored(d), distanceKm: planDayKm(d), status: d.status })),
    data.executed.map((e) => ({ date: e.date, distanceKm: e.distanceKm })),
  );
}

/** Dni tygodnia do zgodności: plan (bez dni startu — wynik startu to inna miara) i wykonanie z dziennika. */
export function recapDays(dates: string[], plan: PlanDayRow[], executed: { date: string; distanceKm: number; durationS: number }[]): RecapDay[] {
  return dates.map((date) => {
    const rows = plan.filter((p) => p.day === date);
    const active = rows.filter((p) => p.status !== "skipped");
    const planned =
      rows.length === 0
        ? null
        : active.length === 0
          ? { distanceKm: 0, durationS: 0, skipped: true }
          : { distanceKm: active.reduce((s, p) => s + planDayKm(p), 0), durationS: active.reduce((s, p) => s + (p.planned_duration_s ?? 0), 0) };
    const e = executed.find((x) => x.date === date);
    return { date, planned, done: e ? { distanceKm: e.distanceKm, durationS: e.durationS } : null };
  });
}

/** Bieżący tydzień: zgodność dzień po dniu (kropki pod wykresem). */
export function currentWeekRecap(data: DashboardData, today: string): WeekRecap {
  return weekRecap(recapDays(data.week, data.days, data.executed), today);
}

export interface LastWeekView {
  recap: WeekRecap;
  streak: number;
  /** średnie regeneracji na tle norm — tylko przy zgodzie na Dane o zdrowiu */
  recovery: ReturnType<typeof weekRecovery> | null;
  weightChangeKg: number | null;
}

/** Karta „Ostatni tydzień”: od poniedziałku do środy, gdy poprzedni tydzień miał plan albo treningi. */
export function lastWeekView(data: DashboardData, today: string, health: boolean): LastWeekView | null {
  if (!isRecapWindow(today)) return null;
  const start = addDays(data.week[0]!, -7);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const recap = weekRecap(recapDays(dates, data.lastWeek.days, data.lastWeek.executed), today, data.weekBeforeKm);
  if (recap.plannedSessions === 0 && recap.doneSessions === 0) return null;
  const trendDays = health ? data.goals.data.days : [];
  const rows = trendDays.map((d) => ({
    day: d.day,
    resting_hr: d.rhr ?? null,
    hrv_ms: d.hrv ?? null,
    sleep_minutes: typeof d.sleepHours === "number" ? d.sleepHours * 60 : null,
  }));
  const recovery = health ? weekRecovery(rows, start) : null;
  const weightChangeKg = weekWeightChange(trendDays, start);
  return { recap, streak: weekStreak(data.activeDates, today), recovery, weightChangeKg };
}

/** Dane celów ograniczone do zakresu udzielonych zgód (bez zgody nie liczymy z cudzych pól). */
export function scopedGoals(goals: GoalsData, granted: GrantedConsents): GoalsData {
  return { ...goals, data: { ...goals.data, days: consentScopedDays(goals.data.days, granted) } };
}

export interface KcalToday {
  eaten: number;
  /** cel dnia z modułu żywienia (typ dnia, bieg, „Dane do wyliczeń”); null = brak danych do wyliczeń */
  target: number | null;
  ratio: number;
  remaining: number | null;
  /** where the missing data is typed in; only without a target */
  missingHref?: string;
}

export interface FoodTodayData {
  kcal: KcalToday;
  /** białko, węglowodany, tłuszcz: zjedzone i cel (puste, gdy nie ma celu dnia) */
  macros: { key: string; label: string; eaten: number; target: number; targetText: string }[];
  /** pory posiłków z dzisiejszą sumą kcal */
  meals: { key: string; label: string; kcal: number }[];
  water: { ml: number; target: number };
}

/**
 * Jedzenie na dziś dla pulpitu — z tego samego modelu dnia co ekran „Żywienie” (computeDay), żeby kafel,
 * karta „Dziś” i Żywienie pokazywały jedną liczbę. Uwaga: cel kalorii z celu wagowego (ekran Cele) liczy
 * osobny moduł i może się różnić — do rozstrzygnięcia przez właściciela (notatka sesji 2026-11-09).
 */
export function foodToday(day: DayData, model: DayModel): FoodTodayData {
  const target = model.target;
  const eaten = model.eaten;
  const balance = target ? dayBalance(target.kcal, eaten.kcal) : null;
  return {
    kcal: { eaten: eaten.kcal, target: target?.kcal ?? null, ratio: balance?.ratio ?? 0, remaining: balance?.remaining ?? null, ...(target ? {} : { missingHref: day.settings ? WELLNESS_HREF : FOOD_DATA_HREF }) },
    macros: target
      ? [
          { key: "protein", label: t("nutrition.macros.protein"), eaten: eaten.proteinG, target: target.macros.proteinG, targetText: fmt(target.macros.proteinG, 0) },
          {
            key: "carbs",
            label: t("nutrition.macros.carbs"),
            eaten: eaten.carbsG,
            target: target.macros.carbsRangeG.min,
            targetText: carbsTargetLabel(target.macros.carbsRangeG, (g) => fmt(g, 0)),
          },
          { key: "fat", label: t("nutrition.macros.fat"), eaten: eaten.fatG, target: target.macros.fatG, targetText: fmt(target.macros.fatG, 0) },
        ]
      : [],
    meals: model.groups.map((g) => ({ key: g.type, label: t(`nutrition.meals.types.${g.type}`), kcal: g.totals.kcal })),
    water: { ml: day.waterMl, target: model.waterTargetMl },
  };
}

export interface TileModel {
  key: string;
  domain: Domain;
  icon: IconName;
  label: string;
  value: string;
  unit?: string;
  sub: string;
  /** 0–1; null = kafel bez pierścienia (brak celu albo nie-postęp, np. odliczanie do startu) */
  fraction: number | null;
  href: string;
  /** stan celu, gdy da się go nazwać (zawsze z ikoną, nie samym kolorem) */
  status?: "ok" | "warn";
  /** optional tap-to-explain text (already translated): a short title and 2–3 plain lines */
  explain?: { action: string; title: string; lines: string[] };
}

const last7 = (goals: GoalsData, today: string) => {
  const days = new Set(dayRange(today, 7));
  return goals.data.days.filter((d) => days.has(d.day));
};

/**
 * Kafle celów dla trybu i zgód. Biegacz: tydzień i start, a z obszaru zdrowia tylko to, na co ustawił cel.
 * Lifestyle: kalorie, waga, kroki, sen. „Oba”: wszystko. Bez zgody na dane kafla nie ma (jest zaproszenie niżej).
 * `kcal` — jedzenie na dziś z modelu dnia żywienia (null, dopóki dzień się nie wczyta albo brak zgody).
 */
export function buildTiles(data: DashboardData, today: string, granted: GrantedConsents, kcal: KcalToday | null): TileModel[] {
  const goals = scopedGoals(data.goals, granted);
  const type = data.userType;
  const goalRow = (kind: keyof typeof GOAL_KIND_DB) => goals.active.find((g) => g.kind === GOAL_KIND_DB[kind]) ?? null;
  const tiles: TileModel[] = [];

  if (runs(type)) {
    const numbers = weekSummary(data);
    const kmGoal = goalRow("weeklyKm");
    const target = kmGoal?.target_value ?? (numbers.plannedKm > 0 ? numbers.plannedKm : null);
    const done = goals.weekKm;
    const progress = target !== null ? weeklyKmProgress(done, target) : null;
    tiles.push({
      key: "weekKm",
      domain: "move",
      icon: "run",
      label: t("dashboard.tiles.weekKm.label"),
      value: formatKm(done),
      unit: t("dashboard.tiles.weekKm.unit"),
      sub:
        progress === null || target === null
          ? t("dashboard.tiles.weekKm.empty")
          : progress.remainingKm <= 0
            ? t("dashboard.tiles.weekKm.done")
            : `${t(kmGoal ? "dashboard.tiles.weekKm.goal" : "dashboard.tiles.weekKm.plan", { km: formatKm(target) })} · ${t("dashboard.tiles.weekKm.left", { km: formatKm(progress.remainingKm) })}`,
      fraction: progress?.fraction ?? null,
      href: kmGoal ? "/app/cele" : "/app/plan",
    });

    const streak = streakSummary(data.activeDates, today);
    if (streak.kind !== "none") {
      const note = streakShieldNote(streak);
      const explainer = streakExplainer(streak);
      const sub =
        note === "comeback"
          ? t("dashboard.tiles.streak.comebackSub")
          : note === "ready"
            ? t("dashboard.tiles.streak.shieldReady")
            : note === "used"
              ? t("dashboard.tiles.streak.shieldUsed", { count: streak.shieldsUsed })
              : t("dashboard.tiles.streak.plain");
      tiles.push({
        key: "streak",
        domain: "move",
        icon: "run",
        label: t("dashboard.tiles.streak.label"),
        value: streak.kind === "comeback" ? t("dashboard.tiles.streak.comebackValue") : String(streak.weeks),
        ...(streak.kind === "running" ? { unit: t("dashboard.tiles.streak.unit") } : {}),
        sub,
        fraction: null,
        href: "/app/plan",
        ...(explainer
          ? { explain: { action: t("dashboard.tiles.streak.explain.action"), title: t("dashboard.tiles.streak.explain.title"), lines: explainer.lines.map((line) => streakExplainText(line, explainer.shieldEvery)) } }
          : {}),
      });
    }

    const next = goals.races[0] ?? null;
    if (next) {
      const days = daysTo(today, next.race_date);
      const targetS = raceTargetS(next, goals.active);
      tiles.push({
        key: "race",
        domain: "move",
        icon: "races",
        label: t("dashboard.tiles.race.label"),
        value: days <= 0 ? t("dashboard.tiles.race.today") : tp("dashboard.tiles.race.days", days),
        sub: targetS === null ? next.name : `${next.name} · ${t("dashboard.tiles.race.goal", { time: formatDuration(targetS) })}`,
        fraction: null,
        href: `/app/starty/${next.id}`,
      });
    } else {
      tiles.push({
        key: "race",
        domain: "move",
        icon: "races",
        label: t("dashboard.tiles.race.label"),
        value: t("dashboard.tiles.race.none"),
        sub: t("dashboard.tiles.race.noneSub"),
        fraction: null,
        href: "/app/starty",
      });
    }
  }

  if (lifestyle(type) && granted.nutrition_data && kcal) {
    tiles.push({
      key: "kcal",
      domain: "food",
      icon: "flame",
      label: t("dashboard.tiles.kcal.label"),
      value: fmt(kcal.eaten, 0),
      unit: t("dashboard.tiles.kcal.unit"),
      sub:
        kcal.target === null || kcal.remaining === null
          ? t("dashboard.tiles.kcal.noTarget")
          : kcal.remaining >= 0
            ? t("dashboard.tiles.kcal.left", { kcal: fmt(kcal.remaining, 0) })
            : t("dashboard.tiles.kcal.over", { kcal: fmt(-kcal.remaining, 0) }),
      fraction: kcal.target === null ? null : kcal.ratio,
      href: kcal.missingHref ?? "/app/zywienie",
    });
  }

  if (granted.health_data) {
    const weightRow = goalRow("weight");
    if (lifestyle(type) || weightRow) {
      const view = weightGoalView(weightRow, goals.data, today, goals.week);
      const picture = view?.plan ?? energyPicture(goals.data.days, goals.data.body, today);
      const progress = view?.plan.progress ?? null;
      tiles.push({
        key: "weight",
        domain: "body",
        icon: "scale",
        label: t("dashboard.tiles.weight.label"),
        value: picture.currentKg !== null ? fmt(picture.currentKg, 1) : "—",
        ...(picture.currentKg !== null ? { unit: t("dashboard.tiles.weight.unit") } : {}),
        sub:
          view && progress
            ? progress.reached
              ? t("dashboard.tiles.weight.reached")
              : `${t("dashboard.tiles.weight.goal", { kg: fmt(view.row.target_value, 1) })} · ${t("dashboard.tiles.weight.left", { kg: fmt(progress.remainingKg, 1) })}`
            : picture.lastWeighIn
              ? t("dashboard.tiles.weight.last", { date: dateLong(picture.lastWeighIn.day, today) })
              : t("dashboard.tiles.weight.none"),
        fraction: view && progress && view.direction !== "maintain" ? progress.fraction : null,
        href: "/app/cele",
        ...(progress?.reached ? { status: "ok" as const } : {}),
      });
    }

    const recent = last7(goals, today);
    const sleepRow = goalRow("sleep");
    if (lifestyle(type) || sleepRow) {
      const values = recent.map((d) => d.sleepHours);
      const logged = values.filter((v): v is number => typeof v === "number");
      const progress = sleepRow ? dailyGoalProgress(values, sleepRow.target_value) : null;
      const average = logged.length > 0 ? logged.reduce((a, b) => a + b, 0) / logged.length : null;
      tiles.push({
        key: "sleep",
        domain: "rest",
        icon: "moon",
        label: t("dashboard.tiles.sleep.label"),
        value: average !== null ? fmt(average, 1) : "—",
        ...(average !== null ? { unit: t("dashboard.tiles.sleep.unit") } : {}),
        sub:
          average === null
            ? t("dashboard.tiles.sleep.none")
            : sleepRow
              ? t("dashboard.tiles.sleep.goal", { h: fmt(sleepRow.target_value, 1) })
              : t("dashboard.goals.noGoal"),
        fraction: progress && average !== null ? progress.fraction : null,
        href: "/app/cele",
      });
    }

    const stepsRow = goalRow("steps");
    if (lifestyle(type) || stepsRow) {
      const target = stepsRow?.target_value ?? HABIT_DEFAULTS.steps ?? null;
      const steps = goals.data.days.find((d) => d.day === today)?.steps ?? null;
      tiles.push({
        key: "steps",
        domain: "move",
        icon: "steps",
        label: t("dashboard.tiles.steps.label"),
        value: steps !== null ? fmt(steps, 0) : "—",
        sub: steps === null ? t("dashboard.tiles.steps.none") : target !== null ? t("dashboard.tiles.steps.goal", { steps: fmt(target, 0) }) : t("dashboard.goals.noGoal"),
        fraction: steps !== null && target !== null && target > 0 ? Math.min(1, steps / target) : null,
        href: "/app/cele",
      });
    }
  }

  return tiles;
}

/** Kroki z ostatnich 7 dni (do wykresu tygodnia w trybie lifestyle) i cel dzienny. */
export function stepsWeek(goals: GoalsData, today: string): { days: { day: string; steps: number | null }[]; target: number | null } {
  const byDay = new Map(goals.data.days.map((d) => [d.day, d.steps ?? null]));
  const stepsRow = goals.active.find((g) => g.kind === GOAL_KIND_DB.steps) ?? null;
  return {
    days: dayRange(today, 7).map((day) => ({ day, steps: byDay.get(day) ?? null })),
    target: stepsRow?.target_value ?? HABIT_DEFAULTS.steps ?? null,
  };
}

/** Is a still-planned session of today a long run (catalogue unit; race days are judged as a race)? */
export function longRunToday(rows: readonly PlanDayRow[]): boolean {
  return rows.some((r) => r.status === "planned" && !r.race_id && isLongDay({ kind: "run", unit: catalogCodeFromId(r.catalog_unit_id) }));
}

/** Days since each weigh-in (input for the weekly weigh-in rule in core). */
export function daysSinceWeighIns(days: GoalsData["data"]["days"], today: string): number[] {
  return days.filter((d) => typeof d.weightKg === "number").map((d) => daysBetween(d.day, today));
}

/** Meals logged on enough of the last 7 days (today not counted) = the user keeps a food diary. */
export function keepsFoodDiary(mealDays: readonly string[], today: string): boolean {
  const from = addDays(today, -7);
  return mealDays.filter((d) => d < today && d >= from).length >= FOOD_HABIT_DAYS;
}

/** Does the user log resting heart rate, HRV or sleep (any entry in the last week)? */
export function logsWellness(days: GoalsData["data"]["days"], today: string): boolean {
  const from = addDays(today, -7);
  return days.some((d) => d.day >= from && (d.rhr != null || d.hrv != null || d.sleepHours != null));
}

/** Does the user log mood or energy (last 14 days)? Counted without today: the first tap of the day must not move the card. */
export function logsMood(days: GoalsData["data"]["days"], today: string): boolean {
  const from = addDays(today, -14);
  return days.some((d) => d.day < today && d.day >= from && (d.mood != null || d.energy != null));
}
