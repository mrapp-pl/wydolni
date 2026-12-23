"use client";

import Link from "next/link";
import { formatKm } from "@wydolni/core/plan-week";
import type { WeekViewDay } from "@wydolni/core/week-view";
import { t } from "@wydolni/ui-tokens/i18n";
import { dayLabel, dayMonth, weekdayLong, weekdayShort } from "@/components/plan/format";
import { Loading } from "@/components/plan/ui";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PrintButton } from "@/components/ui/PrintButton";
import { useWeekViewModel } from "./weekViewModel";

const kmText = (key: "dashboard.week.legendPlanned" | "dashboard.week.legendDone", km: number) => `${t(key)} ${formatKm(km)} km`;

/** Text of a day without kilometres: free, or another training finished (strength, a ride). */
const noRunText = (day: WeekViewDay) => t(day.trained ? "dashboard.week.status.trained" : "dashboard.week.status.none");

/**
 * Accessible name of one day. WCAG 2.5.3 (Label in Name): it starts with the text of the row in the same order, so voice
 * control ("tap śr. 2 grudnia") works; what the row does not show (the plan of a missed day, the long weekday) comes last.
 */
export function dayAriaLabel(day: WeekViewDay): string {
  const planned = day.plannedKm > 0 ? kmText("dashboard.week.legendPlanned", day.plannedKm) : null;
  return [
    dayLabel(day.date),
    day.missed ? t("dashboard.week.status.missed") : planned,
    day.doneKm > 0 ? kmText("dashboard.week.legendDone", day.doneKm) : null,
    day.plannedKm === 0 && day.doneKm === 0 ? noRunText(day) : null,
    day.mealsLogged ? t("dashboard.week.mealsLogged") : null,
    day.isToday ? t("dashboard.tiles.race.today") : null,
    day.missed ? planned : null,
    weekdayLong(day.date),
  ]
    .filter(Boolean)
    .join(", ");
}

/** A day with a run opens the journal; any other day opens the plan. */
export const dayHref = (day: WeekViewDay) => (day.doneKm > 0 ? "/app/dziennik" : "/app/plan");

function DayRow({ day }: { day: WeekViewDay }) {
  return (
    <li>
      <Link
        href={dayHref(day)}
        aria-label={dayAriaLabel(day)}
        aria-current={day.isToday ? "date" : undefined}
        className={[
          "grid min-h-12 pointer-coarse:min-h-14 grid-cols-[4.5rem_1fr] items-center gap-x-3 gap-y-0.5 rounded-control border px-3 py-2 md:h-full md:grid-cols-1 md:content-start md:gap-y-1",
          day.isToday ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-line-strong",
        ].join(" ")}
      >
        {/* the spaces between the texts keep the words apart for tools that compare them with the name */}
        <span className="flex flex-col text-sm leading-tight">
          <span className="font-semibold text-ink">{weekdayShort(day.date)}</span>{" "}
          <span className="text-muted">{dayMonth(day.date)}</span>
        </span>{" "}
        <span className="flex flex-col gap-0.5 text-sm" aria-hidden="true">
          {day.plannedKm > 0 ? (
            <span className={day.missed ? "text-bad" : "text-ink"}>
              {day.missed ? t("dashboard.week.status.missed") : kmText("dashboard.week.legendPlanned", day.plannedKm)}
            </span>
          ) : null}{" "}
          {day.doneKm > 0 ? <span className="font-semibold text-ink">{kmText("dashboard.week.legendDone", day.doneKm)}</span> : null}{" "}
          {day.plannedKm === 0 && day.doneKm === 0 ? <span className={day.trained ? "font-semibold text-ink" : "text-muted"}>{noRunText(day)}</span> : null}{" "}
          {day.mealsLogged ? <span className="text-xs text-muted">✓ {t("dashboard.week.mealsLogged")}</span> : null}{" "}
          {day.isToday ? <span className="text-xs font-medium text-accent">{t("dashboard.tiles.race.today")}</span> : null}
        </span>
      </Link>
    </li>
  );
}

/** Week screen: seven days, planned vs done per day (list on a phone, seven columns from 768 px). */
export function WeekView() {
  const { view, today, error, reload } = useWeekViewModel();
  if (!view || !today) return <Loading text={t("common.loading")} error={error} onRetry={reload} skeleton="calendar" />;

  if (view.empty) {
    return (
      <Card>
        <EmptyState
          icon="plan"
          text={t("dashboard.today.noPlan")}
          action={<ButtonLink href="/app/plan">{t("dashboard.today.makePlan")}</ButtonLink>}
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="print-area flex flex-col gap-3">
        <p className="text-sm font-semibold text-ink">
          {view.plannedKm > 0
            ? t("dashboard.week.summary", { done: formatKm(view.doneKm), planned: formatKm(view.plannedKm) })
            : t("dashboard.week.summaryNoPlan", { done: formatKm(view.doneKm) })}
        </p>
        <ul aria-label={t("dashboard.week.title")} className="grid grid-cols-1 gap-2 md:grid-cols-7">
          {view.days.map((day) => (
            <DayRow key={day.date} day={day} />
          ))}
        </ul>
      </div>
      <div>
        <PrintButton label={t("dashboard.week.print")} />
      </div>
    </div>
  );
}
