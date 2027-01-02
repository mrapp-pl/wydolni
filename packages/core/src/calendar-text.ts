// Spoken and written text of one nutrition-calendar day, shared by the web panel and the phone (#1867).
// Core does not import i18n or number formatting: each app passes its own `t` and `fmt`, so the logic exists once.

import { formatDayLabel } from "./calendar";
import type { NutritionCalendarCell, RaceWeekCarbs } from "./nutrition-calendar";

export interface CalendarTextEnv {
  /** Translator over the `nutrition.*` keys (apps pass `t` from `@wydolni/ui-tokens/i18n`). */
  t: (key: string, params?: Record<string, string | number>) => string;
  /** Polish number formatting with at most `digits` decimals. */
  fmt: (value: number, digits: number) => string;
  /** false = no nutrition consent: the day says nothing about meals, not even that they are missing. */
  food?: boolean;
}

/** "Race week: carbs first" sentence of a day (guidance only): when the race is and the day's carbohydrate range in grams. */
export function raceWeekCarbsLine(env: CalendarTextEnv, r: RaceWeekCarbs): string {
  return env.t(r.daysBefore === 1 ? "nutrition.calendar.raceWeekCarbs.tomorrow" : "nutrition.calendar.raceWeekCarbs.inDays", {
    name: r.raceName,
    days: String(r.daysBefore),
    min: env.fmt(r.carbsRangeG.min, 0),
    max: env.fmt(r.carbsRangeG.max, 0),
  });
}

/** Races of the day as words: "start: name, 10 km"; a race that is not planned any more says its status instead of hiding. */
export function raceLines(env: CalendarTextEnv, c: NutritionCalendarCell): string[] {
  return c.races.map((r) => {
    const base = r.distanceM !== null ? env.t("nutrition.calendar.race", { name: r.name, km: env.fmt(r.distanceM / 1000, 1) }) : env.t("nutrition.calendar.raceNoKm", { name: r.name });
    return r.status === "planned" ? base : `${base} (${env.t(`nutrition.calendar.raceStatus.${r.status}`)})`;
  });
}

function wellnessMarks(env: CalendarTextEnv, c: NutritionCalendarCell): string[] {
  return [
    c.weightKg !== null ? env.t("nutrition.calendar.weight", { value: env.fmt(c.weightKg, 1) }) : env.t("nutrition.calendar.weightNotLogged"),
    env.t(c.sleepLogged ? "nutrition.calendar.sleepLogged" : "nutrition.calendar.sleepNotLogged"),
  ];
}

/** Training of the day in words, one part per kind ("bieg zrobiony", "siłownia w planie"); empty when there is none. */
export function trainingParts(env: CalendarTextEnv, c: NutritionCalendarCell): string[] {
  if (c.sessions && c.sessions.length > 0) return c.sessions.map((s) => env.t(`nutrition.calendar.session.${s.kind}.${s.state}`));
  return c.training ? [env.t(`nutrition.calendar.training.${c.training}`)] : [];
}

/** One spoken label per cell: date, kcal vs target, status, training (done / planned / missed), weight and sleep marks. */
export function cellLabel(env: CalendarTextEnv, c: NutritionCalendarCell, health: boolean): string {
  const { t, fmt } = env;
  const date = formatDayLabel(c.date, "weekdayDate");
  const training = trainingParts(env, c);
  const marks = health ? wellnessMarks(env, c) : [];
  const races = raceLines(env, c);
  if (env.food === false) return [date, ...training, ...races, ...marks].join(". ");
  if (!c.logged) return [date, t("nutrition.calendar.notLogged"), ...training, ...(c.raceWeekCarbs ? [raceWeekCarbsLine(env, c.raceWeekCarbs)] : []), ...races, ...marks].join(". ");
  const parts = [date, t("nutrition.kcal", { value: fmt(c.eatenKcal, 0) })];
  if (c.targetKcal !== null) parts.push(t("nutrition.calendar.ofTarget", { value: fmt(c.targetKcal, 0) }));
  if (c.open) parts.push(t("nutrition.calendar.status.open"));
  else if (c.status) parts.push(t(`nutrition.calendar.status.${c.status}`));
  if (c.completeness === "partial") parts.push(t("nutrition.calendar.partial"));
  if (training.length > 0) parts.push(...training);
  else if (c.trained) parts.push(t("nutrition.calendar.trained"));
  if (c.keyDayCarbs) parts.push(t(`nutrition.calendar.keyDay.${c.keyDayCarbs}`));
  if (c.raceWeekCarbs) parts.push(raceWeekCarbsLine(env, c.raceWeekCarbs));
  parts.push(...races, ...marks);
  return parts.join(". ");
}

/** The planned session of the day: "Bieg progowy · 10 km"; empty when the plan names none. */
export function plannedText(env: CalendarTextEnv, c: NutritionCalendarCell): string {
  return [c.plannedTitle, c.plannedDistanceM !== null ? env.t("nutrition.calendar.plannedKm", { value: env.fmt(c.plannedDistanceM / 1000, 1) }) : null].filter((x) => x !== null).join(" · ");
}

/** Spoken label of a week row: the cell label and the planned session, which the row shows as text. */
export function weekRowLabel(env: CalendarTextEnv, c: NutritionCalendarCell, health: boolean): string {
  const plan = plannedText(env, c);
  return [cellLabel(env, c, health), ...(plan ? [env.t("nutrition.calendar.plannedSession", { title: plan })] : [])].join(". ");
}

/** Text lines of one day (week row and day sheet); every state has a word, not only a colour or shape. */
export function dayLines(env: CalendarTextEnv, c: NutritionCalendarCell, health: boolean): string[] {
  const { t, fmt } = env;
  const lines: string[] = [];
  if (env.food === false) {
    // Nothing about meals without the consent.
  } else if (c.logged) {
    lines.push(t("nutrition.kcal", { value: fmt(c.eatenKcal, 0) }) + (c.targetKcal !== null ? ` · ${t("nutrition.calendar.ofTarget", { value: fmt(c.targetKcal, 0) })}` : ""));
    if (c.open) lines.push(t("nutrition.calendar.status.open"));
    else if (c.status) lines.push(t(`nutrition.calendar.status.${c.status}`));
    if (c.completeness === "partial") lines.push(t("nutrition.calendar.partial"));
  } else lines.push(t("nutrition.calendar.notLogged"));
  lines.push(...trainingParts(env, c));
  const plan = plannedText(env, c);
  if (plan) lines.push(t("nutrition.calendar.plannedSession", { title: plan }));
  if (env.food !== false && c.keyDayCarbs) lines.push(t(`nutrition.calendar.keyDay.${c.keyDayCarbs}`));
  if (env.food !== false && c.raceWeekCarbs) lines.push(raceWeekCarbsLine(env, c.raceWeekCarbs));
  lines.push(...raceLines(env, c));
  if (c.weightKg !== null) lines.push(t("nutrition.calendar.weight", { value: fmt(c.weightKg, 1) }));
  else if (health) lines.push(t("nutrition.calendar.weightNotLogged"));
  if (health) lines.push(t(c.sleepLogged ? "nutrition.calendar.sleepLogged" : "nutrition.calendar.sleepNotLogged"));
  return lines;
}

/**
 * The two short lines of one day in the phone's week list (#2443): what the day is for, then the numbers logged that
 * day. Everything longer (targets, carbohydrate notes, what is missing) stays in the day sheet and in `cellLabel`.
 */
export function weekRow(env: CalendarTextEnv, c: NutritionCalendarCell, health: boolean, today: string): { title: string; detail: string | null } {
  const { t, fmt } = env;
  const plan = plannedText(env, c);
  // A planned run that already has its title or distance needs no "in the plan" after it: the outline mark says so.
  const named = plan !== "";
  const state = named
    ? trainingParts(env, {
        ...c,
        sessions: c.sessions?.filter((s) => !(s.kind === "run" && s.state === "planned")),
        training: c.sessions && c.sessions.length > 0 ? null : c.training === "planned" ? null : c.training,
      })
    : trainingParts(env, c);
  const session = [...raceLines(env, c), plan, ...state].filter(Boolean).join(" · ");
  const title = session === "" ? t("nutrition.calendar.weekRow.free") : session.charAt(0).toLocaleUpperCase("pl") + session.slice(1);

  const detail: string[] = [];
  if (env.food === false) {
    // Nothing about meals without the consent.
  } else if (c.logged) {
    detail.push(t("nutrition.kcal", { value: fmt(c.eatenKcal, 0) }));
    if (c.open) detail.push(t("nutrition.calendar.status.open"));
    else if (c.status) detail.push(t(`nutrition.calendar.status.${c.status}`));
    if (c.completeness === "partial") detail.push(t("nutrition.calendar.weekRow.partial"));
  } else if (c.date <= today) detail.push(t("nutrition.calendar.weekRow.noMeals"));
  if (c.weightKg !== null) detail.push(t("nutrition.calendar.kg", { value: fmt(c.weightKg, 1) }));
  if (health && c.sleepLogged) detail.push(t("nutrition.calendar.weekRow.sleep"));
  return { title, detail: detail.length > 0 ? detail.join(" · ") : null };
}
