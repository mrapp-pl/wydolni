// Spoken and written lines of one calendar day on the phone; same wording as the web calendar (nutrition.calendar.*).

import { formatDayLabel } from "@wydolni/core/calendar";
import type { NutritionCalendarCell, RaceWeekCarbs } from "@wydolni/core/nutrition-calendar";
import { t } from "@wydolni/ui-tokens/i18n";
import { fmt } from "@/components/nutrition/parts";

/** Races of the day as words: "start: name, 10 km"; a race that is not planned any more says its status instead of hiding. */
/** "Race week: carbs first" sentence of a day (guidance only): when the race is and the day's carbohydrate range in grams. */
export function raceWeekCarbsLine(r: RaceWeekCarbs): string {
  return t(r.daysBefore === 1 ? "nutrition.calendar.raceWeekCarbs.tomorrow" : "nutrition.calendar.raceWeekCarbs.inDays", { name: r.raceName, days: String(r.daysBefore), min: fmt(r.carbsRangeG.min, 0), max: fmt(r.carbsRangeG.max, 0) });
}

export function raceLines(c: NutritionCalendarCell): string[] {
  return c.races.map((r) => {
    const base = r.distanceM !== null ? t("nutrition.calendar.race", { name: r.name, km: fmt(r.distanceM / 1000, 1) }) : t("nutrition.calendar.raceNoKm", { name: r.name });
    return r.status === "planned" ? base : `${base} (${t(`nutrition.calendar.raceStatus.${r.status}`)})`;
  });
}

/** One spoken label per cell: date, kcal vs target, status, training, weight and sleep marks. */
export function cellLabel(c: NutritionCalendarCell, health: boolean): string {
  const date = formatDayLabel(c.date, "weekdayDate");
  const training = c.training ? t(`nutrition.calendar.training.${c.training}`) : null;
  const marks = health
    ? [c.weightKg !== null ? t("nutrition.calendar.weight", { value: fmt(c.weightKg, 1) }) : t("nutrition.calendar.weightNotLogged"), t(c.sleepLogged ? "nutrition.calendar.sleepLogged" : "nutrition.calendar.sleepNotLogged")]
    : [];
  const races = raceLines(c);
  if (!c.logged) return [date, t("nutrition.calendar.notLogged"), ...(training ? [training] : []), ...(c.raceWeekCarbs ? [raceWeekCarbsLine(c.raceWeekCarbs)] : []), ...races, ...marks].join(". ");
  const parts = [date, t("nutrition.kcal", { value: fmt(c.eatenKcal, 0) })];
  if (c.targetKcal !== null) parts.push(t("nutrition.calendar.ofTarget", { value: fmt(c.targetKcal, 0) }));
  if (c.open) parts.push(t("nutrition.calendar.status.open"));
  else if (c.status) parts.push(t(`nutrition.calendar.status.${c.status}`));
  if (c.completeness === "partial") parts.push(t("nutrition.calendar.partial"));
  if (training) parts.push(training);
  else if (c.trained) parts.push(t("nutrition.calendar.trained"));
  if (c.keyDayCarbs) parts.push(t(`nutrition.calendar.keyDay.${c.keyDayCarbs}`));
  if (c.raceWeekCarbs) parts.push(raceWeekCarbsLine(c.raceWeekCarbs));
  parts.push(...races, ...marks);
  return parts.join(". ");
}

/** Text lines of one day (week row and day sheet); every state has a word, not only a colour or shape. */
export function dayLines(c: NutritionCalendarCell, health: boolean): string[] {
  const lines: string[] = [];
  if (c.logged) {
    lines.push(t("nutrition.kcal", { value: fmt(c.eatenKcal, 0) }) + (c.targetKcal !== null ? ` · ${t("nutrition.calendar.ofTarget", { value: fmt(c.targetKcal, 0) })}` : ""));
    if (c.open) lines.push(t("nutrition.calendar.status.open"));
    else if (c.status) lines.push(t(`nutrition.calendar.status.${c.status}`));
    if (c.completeness === "partial") lines.push(t("nutrition.calendar.partial"));
  } else lines.push(t("nutrition.calendar.notLogged"));
  if (c.training) lines.push(t(`nutrition.calendar.training.${c.training}`));
  const plan = [c.plannedTitle, c.plannedDistanceM !== null ? t("nutrition.calendar.plannedKm", { value: fmt(c.plannedDistanceM / 1000, 1) }) : null].filter((x): x is string => x !== null);
  if (plan.length > 0) lines.push(t("nutrition.calendar.plannedSession", { title: plan.join(" · ") }));
  if (c.keyDayCarbs) lines.push(t(`nutrition.calendar.keyDay.${c.keyDayCarbs}`));
  if (c.raceWeekCarbs) lines.push(raceWeekCarbsLine(c.raceWeekCarbs));
  lines.push(...raceLines(c));
  if (c.weightKg !== null) lines.push(t("nutrition.calendar.weight", { value: fmt(c.weightKg, 1) }));
  else if (health) lines.push(t("nutrition.calendar.weightNotLogged"));
  if (health) lines.push(t(c.sleepLogged ? "nutrition.calendar.sleepLogged" : "nutrition.calendar.sleepNotLogged"));
  return lines;
}
