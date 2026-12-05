"use client";

import Link from "next/link";
import { formatKm } from "@wydolni/core/plan-week";
import { weekView, type WeekViewDay } from "@wydolni/core/week-view";
import { planDayKm } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { useLocalData } from "@/components/plan/data";
import { dayMonth, weekdayLong, weekdayShort } from "@/components/plan/format";
import { Loading } from "@/components/plan/ui";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { loadDashboard } from "./model";

/** Full text for one day row, read by screen readers instead of the visual cells. */
export function dayAriaLabel(day: WeekViewDay): string {
  const label = `${weekdayLong(day.date)} ${dayMonth(day.date)}`;
  const args = { day: label, planned: formatKm(day.plannedKm), done: formatKm(day.doneKm) };
  const text =
    day.plannedKm > 0 && day.doneKm > 0
      ? t("dashboard.weekView.labelBoth", args)
      : day.missed
        ? t("dashboard.weekView.labelMissed", args)
        : day.plannedKm > 0
          ? t("dashboard.weekView.labelPlanned", args)
          : day.doneKm > 0
            ? t("dashboard.weekView.labelDone", args)
            : t("dashboard.weekView.labelRest", args);
  return day.isToday ? t("dashboard.weekView.todayLabel", { label: text }) : text;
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
        <span className="flex flex-col text-sm leading-tight">
          <span className="font-semibold text-ink">{weekdayShort(day.date)}</span>
          <span className="text-muted">{dayMonth(day.date)}</span>
        </span>
        <span className="flex flex-col gap-0.5 text-sm" aria-hidden="true">
          {day.plannedKm > 0 ? (
            <span className={day.missed ? "text-bad" : "text-ink"}>
              {day.missed ? t("dashboard.weekView.missed") : t("dashboard.weekView.planned", { km: formatKm(day.plannedKm) })}
            </span>
          ) : null}
          {day.doneKm > 0 ? <span className="font-semibold text-ink">{t("dashboard.weekView.done", { km: formatKm(day.doneKm) })}</span> : null}
          {day.plannedKm === 0 && day.doneKm === 0 ? <span className="text-muted">{t("dashboard.weekView.rest")}</span> : null}
          {day.isToday ? <span className="text-xs font-medium text-accent">{t("dashboard.weekView.todayBadge")}</span> : null}
        </span>
      </Link>
    </li>
  );
}

/** Week screen: seven days, planned vs done per day (list on a phone, seven columns from 768 px). */
export function WeekView() {
  const { data, today, error, reload } = useLocalData(loadDashboard);
  if (!data || !today) return <Loading text={t("common.loading")} error={error} onRetry={reload} />;

  const view = weekView({
    date: today,
    today,
    planned: data.days.filter((d) => d.status !== "skipped").map((d) => ({ date: d.day, km: planDayKm(d) })),
    done: data.executed.map((e) => ({ date: e.date, km: e.distanceKm })),
  });

  if (view.empty) {
    return (
      <Card>
        <EmptyState
          icon="plan"
          text={t("dashboard.weekView.emptyText")}
          action={<ButtonLink href="/app/plan">{t("dashboard.weekView.emptyAction")}</ButtonLink>}
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-ink">
        {view.plannedKm > 0
          ? t("dashboard.weekView.total", { done: formatKm(view.doneKm), planned: formatKm(view.plannedKm) })
          : t("dashboard.weekView.totalNoPlan", { done: formatKm(view.doneKm) })}
      </p>
      <ul aria-label={t("dashboard.weekView.list")} className="grid grid-cols-1 gap-2 md:grid-cols-7">
        {view.days.map((day) => (
          <DayRow key={day.date} day={day} />
        ))}
      </ul>
    </div>
  );
}
