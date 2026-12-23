"use client";

import Link from "next/link";
import type { WeekViewDay } from "@wydolni/core/week-view";
import { t } from "@wydolni/ui-tokens/i18n";
import { weekdayShort } from "@/components/plan/format";
import { Card } from "@/components/ui/Card";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { dayAriaLabel, dayHref } from "./WeekView";
import { useWeekViewModel, type WeekRows } from "./weekViewModel";

type Mark = "done" | "missed" | "planned" | "none";

/** One shape per state, so the state never rests on colour alone; the full sentence is the link's aria-label. */
export function dayMark(day: WeekViewDay): Mark {
  if (day.doneKm > 0) return "done";
  if (day.missed) return "missed";
  if (day.plannedKm > 0) return "planned";
  return "none";
}

const MARK_TEXT: Record<Mark, string> = { done: "✓", missed: "✗", planned: "○", none: "–" };

/**
 * Compact seven-day strip: planned vs done vs meals logged, one tap opens the day. Hidden when the week is empty.
 * `rows` = the week a screen has already loaded (Today); without it the strip reads the week itself and keeps its
 * place meanwhile, so the cards below do not jump.
 */
export function WeekStrip({ rows }: { rows?: WeekRows }) {
  const { view, error } = useWeekViewModel(rows);
  if (!view && !error) {
    return (
      <Card className="flex flex-col gap-2" aria-hidden="true">
        <p className="text-sm font-semibold text-ink">{t("dashboard.week.stripTitle")}</p>
        <SkeletonBlock className="h-24" />
      </Card>
    );
  }
  if (!view || view.empty) return null;
  return (
    <Card className="flex flex-col gap-2">
      <p className="text-sm font-semibold text-ink">{t("dashboard.week.stripTitle")}</p>
      <ul aria-label={t("dashboard.week.stripTitle")} className="grid grid-cols-7 gap-1">
        {view.days.map((day) => (
          <li key={day.date}>
            <Link
              href={dayHref(day)}
              aria-label={dayAriaLabel(day)}
              aria-current={day.isToday ? "date" : undefined}
              className={[
                "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-control border px-1 py-1.5 text-sm",
                day.isToday ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-line-strong",
              ].join(" ")}
            >
              <span aria-hidden="true" className="text-sm text-muted">
                {weekdayShort(day.date).replace(".", "")}
              </span>
              <span aria-hidden="true" className={["font-numeric text-lg", day.missed ? "text-bad" : "text-ink"].join(" ")}>
                {MARK_TEXT[dayMark(day)]}
              </span>
              <span aria-hidden="true" className="text-sm text-muted">
                {day.mealsLogged ? "•" : " "}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
