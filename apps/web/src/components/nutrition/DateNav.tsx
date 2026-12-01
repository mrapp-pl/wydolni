"use client";

import { addDays, isDay } from "@wydolni/core/local-day";
import { t } from "@wydolni/ui-tokens/i18n";
import { Icon } from "@/components/ui/Icon";
import { dayLabel } from "./format";

type DateNavProps = { day: string; today: string | null; onChange: (day: string) => void };

/** Nawigacja po dniach: poprzedni / data (wybór z kalendarza) / następny + powrót do dziś. */
export function DateNav({ day, today, onChange }: DateNavProps) {
  const arrow =
    "inline-flex min-h-9 min-w-9 items-center justify-center rounded-pill bg-lane text-ink hover:bg-line pointer-coarse:min-h-11 pointer-coarse:min-w-11";
  return (
    <nav aria-label={t("nutrition.date.pick")} className="flex flex-wrap items-center gap-1.5">
      <button type="button" className={arrow} onClick={() => onChange(addDays(day, -1))} aria-label={t("nutrition.date.prev")}>
        <Icon name="chevronRight" size={18} className="rotate-180" />
      </button>
      <label className="relative flex min-h-9 min-w-0 flex-1 items-center justify-center rounded-pill bg-lane px-4 text-sm font-semibold text-ink pointer-coarse:min-h-11 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent sm:flex-none">
        <span aria-hidden="true" className="truncate first-letter:uppercase sm:hidden">
          {dayLabel(day, { weekday: "short", day: "numeric", month: "long" })}
        </span>
        <span aria-hidden="true" className="hidden truncate first-letter:uppercase sm:inline">
          {dayLabel(day)}
        </span>
        <span className="sr-only">{`${dayLabel(day)}. ${t("nutrition.date.pick")}`}</span>
        <input
          type="date"
          value={day}
          onChange={(e) => {
            if (isDay(e.target.value)) onChange(e.target.value);
          }}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
      <button type="button" className={arrow} onClick={() => onChange(addDays(day, 1))} aria-label={t("nutrition.date.next")}>
        <Icon name="chevronRight" size={18} />
      </button>
      {today && day !== today ? (
        <button
          type="button"
          onClick={() => onChange(today)}
          className="inline-flex min-h-9 items-center rounded-pill px-3 text-sm font-semibold text-accent hover:bg-accent-soft pointer-coarse:min-h-11"
        >
          {t("nutrition.date.today")}
        </button>
      ) : null}
    </nav>
  );
}
