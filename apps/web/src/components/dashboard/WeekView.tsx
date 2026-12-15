"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatKm } from "@wydolni/core/plan-week";
import { weekView, type WeekViewDay } from "@wydolni/core/week-view";
import { planDayKm } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { useLocalData } from "@/components/plan/data";
import { dayMonth, weekdayLong, weekdayShort } from "@/components/plan/format";
import { useConsents } from "@/components/legal/useConsents";
import { useRepos } from "@/components/nutrition/model";
import { Loading } from "@/components/plan/ui";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PrintButton } from "@/components/ui/PrintButton";
import { loadDashboard } from "./model";

const kmText = (key: "dashboard.week.legendPlanned" | "dashboard.week.legendDone", km: number) => `${t(key)} ${formatKm(km)} km`;

/** Full text for one day row, read by screen readers instead of the visual cells. */
export function dayAriaLabel(day: WeekViewDay): string {
  const parts = [`${weekdayLong(day.date)} ${dayMonth(day.date)}`];
  if (day.plannedKm > 0) parts.push(kmText("dashboard.week.legendPlanned", day.plannedKm));
  if (day.doneKm > 0) parts.push(kmText("dashboard.week.legendDone", day.doneKm));
  else if (day.missed) parts.push(t("dashboard.week.status.missed"));
  if (day.plannedKm === 0 && day.doneKm === 0) parts.push(t("dashboard.week.status.none"));
  if (day.mealsLogged) parts.push(t("dashboard.week.mealsLogged"));
  if (day.isToday) parts.push(t("dashboard.tiles.race.today"));
  return parts.join(", ");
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
              {day.missed ? t("dashboard.week.status.missed") : kmText("dashboard.week.legendPlanned", day.plannedKm)}
            </span>
          ) : null}
          {day.doneKm > 0 ? <span className="font-semibold text-ink">{kmText("dashboard.week.legendDone", day.doneKm)}</span> : null}
          {day.plannedKm === 0 && day.doneKm === 0 ? <span className="text-muted">{t("dashboard.week.status.none")}</span> : null}
          {day.mealsLogged ? <span className="text-xs text-muted">✓ {t("dashboard.week.mealsLogged")}</span> : null}
          {day.isToday ? <span className="text-xs font-medium text-accent">{t("dashboard.tiles.race.today")}</span> : null}
        </span>
      </Link>
    </li>
  );
}

/** Week screen: seven days, planned vs done per day (list on a phone, seven columns from 768 px). */
export function WeekView() {
  const { data, today, error, reload } = useLocalData(loadDashboard);
  const { states } = useConsents();
  const repos = useRepos();
  // Logged-meal marks come from the user's own meals and only with the nutrition consent; otherwise no marks.
  const [loggedDates, setLoggedDates] = useState<string[]>([]);
  const wantMeals = Boolean(today && states?.nutrition_data.granted);
  useEffect(() => {
    if (!wantMeals || !today) return;
    let active = true;
    repos.nutrition
      .copyLog(today)
      .then((entries) => active && setLoggedDates(entries.map((e) => e.day)))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [wantMeals, today, repos]);
  if (!data || !today) return <Loading text={t("common.loading")} error={error} onRetry={reload} skeleton="calendar" />;

  const view = weekView({
    date: today,
    today,
    planned: data.days.filter((d) => d.status !== "skipped").map((d) => ({ date: d.day, km: planDayKm(d) })),
    done: data.executed.map((e) => ({ date: e.date, km: e.distanceKm })),
    loggedDates: wantMeals ? loggedDates : [],
  });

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
