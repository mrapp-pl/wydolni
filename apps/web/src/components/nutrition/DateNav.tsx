"use client";

import { useState } from "react";
import { addDays, linkedDay } from "@wydolni/core/calendar";
import { t } from "@wydolni/ui-tokens/i18n";
import { StepButton } from "@/components/ui/StepButton";
import { dayLabel } from "./format";

type DateNavProps = { day: string; today: string | null; onChange: (day: string) => void };

/** Nawigacja po dniach: poprzedni / data (wybór z kalendarza) / następny + powrót do dziś. */
export function DateNav({ day, today, onChange }: DateNavProps) {
  // A year typed on the keyboard passes through 0002, 0020 and 0202: the field keeps the text, the screen waits for a day it can open.
  const [typing, setTyping] = useState<string | null>(null);
  return (
    <nav aria-label={t("nutrition.date.pick")} className="flex flex-wrap items-center gap-1.5">
      <StepButton direction="prev" onClick={() => onChange(addDays(day, -1))} aria-label={t("nutrition.date.prev")} />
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
          value={typing ?? day}
          onChange={(e) => {
            const picked = linkedDay(e.target.value);
            setTyping(picked ? null : e.target.value);
            if (picked) onChange(picked);
          }}
          onBlur={() => setTyping(null)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
      <StepButton direction="next" onClick={() => onChange(addDays(day, 1))} aria-label={t("nutrition.date.next")} />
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
