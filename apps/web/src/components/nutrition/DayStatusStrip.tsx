import { dayStatusItems } from "@wydolni/core/day-status";
import type { NutritionCalendarCell } from "@wydolni/core/nutrition-calendar";
import { type MessageKey, t } from "@wydolni/ui-tokens/i18n";

/** One-glance row for a calendar day: food, training (and with consent weight, sleep), each with a shape and a word. */
export function DayStatusStrip({ cell, health }: { cell: NutritionCalendarCell; health: boolean }) {
  return (
    <ul aria-label={t("nutrition.calendar.dayStatus.label")} className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink">
      {dayStatusItems(cell, health).map((i) => (
        <li key={i.key} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="font-numeric">
            {i.mark}
          </span>
          {t(`nutrition.calendar.dayStatus.${i.key}.${i.state}` as MessageKey)}
        </li>
      ))}
    </ul>
  );
}
