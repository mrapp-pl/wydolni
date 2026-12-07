// Spoken and written lines of one calendar day on the phone; same wording as the web calendar (nutrition.calendar.*).

import { formatDayLabel } from "@wydolni/core/calendar";
import type { NutritionCalendarCell } from "@wydolni/core/nutrition-calendar";
import { t } from "@wydolni/ui-tokens/i18n";
import { fmt } from "@/components/nutrition/parts";

/** One spoken label per cell: date, kcal vs target, status, training, weight and sleep marks. */
export function cellLabel(c: NutritionCalendarCell, health: boolean): string {
  const date = formatDayLabel(c.date, "weekdayDate");
  const training = c.training ? t(`nutrition.calendar.training.${c.training}`) : null;
  const marks = health
    ? [c.weightKg !== null ? t("nutrition.calendar.weight", { value: fmt(c.weightKg, 1) }) : t("nutrition.calendar.weightNotLogged"), t(c.sleepLogged ? "nutrition.calendar.sleepLogged" : "nutrition.calendar.sleepNotLogged")]
    : [];
  if (!c.logged) return [date, t("nutrition.calendar.notLogged"), ...(training ? [training] : []), ...marks].join(". ");
  const parts = [date, t("nutrition.kcal", { value: fmt(c.eatenKcal, 0) })];
  if (c.targetKcal !== null) parts.push(t("nutrition.calendar.ofTarget", { value: fmt(c.targetKcal, 0) }));
  if (c.open) parts.push(t("nutrition.calendar.status.open"));
  else if (c.status) parts.push(t(`nutrition.calendar.status.${c.status}`));
  if (training) parts.push(training);
  else if (c.trained) parts.push(t("nutrition.calendar.trained"));
  parts.push(...marks);
  return parts.join(". ");
}

/** Text lines of one day (week row and day sheet); every state has a word, not only a colour or shape. */
export function dayLines(c: NutritionCalendarCell, health: boolean): string[] {
  const lines: string[] = [];
  if (c.logged) {
    lines.push(t("nutrition.kcal", { value: fmt(c.eatenKcal, 0) }) + (c.targetKcal !== null ? ` · ${t("nutrition.calendar.ofTarget", { value: fmt(c.targetKcal, 0) })}` : ""));
    if (c.open) lines.push(t("nutrition.calendar.status.open"));
    else if (c.status) lines.push(t(`nutrition.calendar.status.${c.status}`));
  } else lines.push(t("nutrition.calendar.notLogged"));
  if (c.training) lines.push(t(`nutrition.calendar.training.${c.training}`));
  const plan = [c.plannedTitle, c.plannedDistanceM !== null ? t("nutrition.calendar.plannedKm", { value: fmt(c.plannedDistanceM / 1000, 1) }) : null].filter((x): x is string => x !== null);
  if (plan.length > 0) lines.push(t("nutrition.calendar.plannedSession", { title: plan.join(" · ") }));
  if (c.weightKg !== null) lines.push(t("nutrition.calendar.weight", { value: fmt(c.weightKg, 1) }));
  else if (health) lines.push(t("nutrition.calendar.weightNotLogged"));
  if (health) lines.push(t(c.sleepLogged ? "nutrition.calendar.sleepLogged" : "nutrition.calendar.sleepNotLogged"));
  return lines;
}
