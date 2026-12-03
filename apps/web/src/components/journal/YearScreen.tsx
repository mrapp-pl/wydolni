"use client";

import { useState } from "react";
import { todayLocal } from "@wydolni/core/calendar";
import { formatKm } from "@wydolni/core/plan-week";
import { defaultReviewYear, reviewYears, yearRecords, yearReview, type YearActivity } from "@wydolni/core/year-review";
import type { ActivityRow } from "@wydolni/data/activities";
import { RUN_SPORTS } from "@wydolni/data/nutrition-day";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { fmt, fmtSigned } from "@/components/nutrition/format";
import { dayMonth } from "@/components/plan/format";
import { Loading, SectionTitle, Select } from "@/components/plan/ui";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Card } from "@/components/ui/Card";
import { useActivities } from "./useJournal";
import { MonthBars } from "./MonthBars";
import { YearRecordsCard } from "./YearRecordsCard";
import { shareImageFile } from "./shareImage";
import { yearImage } from "./yearImage";

export function toYearActivity(a: ActivityRow): YearActivity {
  return {
    date: a.local_date,
    run: RUN_SPORTS.has(a.sport),
    distanceKm: (a.distance_m ?? 0) / 1000,
    durationS: a.duration_s ?? 0,
    elevationGainM: a.elevation_gain_m ?? null,
    source: a.source,
  };
}

const monthName = (m: number) => t(`plan.monthName.m${m}` as MessageKey);
const monthShort = (m: number) => monthName(m).slice(0, 3).toLowerCase();

/** „Twój rok”: liczby roku, kilometry miesiąc po miesiącu i obraz do udostępnienia (PNG z przeglądarki). */
export function YearScreen() {
  const { rows, error, reload } = useActivities();
  const [picked, setPicked] = useState<number | null>(null);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  if (!rows) return <Loading text={t("common.loading")} error={error} onRetry={reload} />;

  const today = todayLocal();
  const activities = rows.map(toYearActivity);
  const years = reviewYears(activities);
  const year = picked ?? (years.includes(defaultReviewYear(today)) ? defaultReviewYear(today) : (years[0] ?? defaultReviewYear(today)));
  const r = yearReview(activities, year);
  const max = Math.max(...r.monthlyKm, 1);

  const stats: { value: string; label: string }[] = [
    { value: String(r.runs), label: t("journal.year.runs") },
    { value: fmt(r.hours, 0), label: t("journal.year.hours") },
    ...(r.longestRun ? [{ value: `${formatKm(r.longestRun.km)} km`, label: t("journal.year.longest") }] : []),
    ...(r.bestMonth ? [{ value: monthName(r.bestMonth.month), label: t("journal.year.bestMonth") }] : []),
    { value: String(r.longestWeekStreak), label: t("journal.year.streak") },
    ...(r.elevationM > 0 ? [{ value: fmt(r.elevationM, 0), label: t("journal.year.elevation") }] : [{ value: String(r.activeDays), label: t("journal.year.activeDays") }]),
  ];

  async function share(download: boolean) {
    setStatus(null);
    const blob = await yearImage(
      r,
      {
        title: t("journal.year.imageTitle"),
        heading: String(year),
        kmLabel: t("journal.year.km"),
        stats,
        monthLabels: Array.from({ length: 12 }, (_, i) => monthShort(i + 1)),
        footer: t("journal.year.imageFooter"),
      },
      formatKm(r.runKm, 0),
    );
    const outcome = await shareImageFile(blob, `wydolni-${year}.png`, t("journal.year.heading", { year }), download);
    if (outcome === "cancelled") return;
    if (outcome === "failed") setStatus({ tone: "error", text: t("journal.year.shareFailed") });
    else setStatus({ tone: "ok", text: t("journal.year.shared") });
  }

  return (
    <>
      {years.length > 1 ? (
        <div className="max-w-40">
          <Select label={t("journal.year.pick")} value={String(year)} onChange={(e) => setPicked(Number(e.target.value))}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
        </div>
      ) : null}

      {r.sessions === 0 ? (
        <Card>
          <EmptyState
            icon="journal"
            text={t("journal.year.empty")}
            action={<ButtonLink href="/app/dziennik" size="sm">{t("journal.year.emptyAction")}</ButtonLink>}
          />
        </Card>
      ) : (
        <>
          <Card className="flex flex-col gap-4">
            <SectionTitle>{t("journal.year.heading", { year })}</SectionTitle>
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <p className="font-numeric text-4xl font-bold text-ink">
                {formatKm(r.runKm, 0)} <span className="text-lg font-semibold text-muted">{t("journal.year.km")}</span>
              </p>
              {r.previousRunKm !== null ? (
                <p className="text-md text-muted">{t("journal.year.vsPrevious", { delta: fmtSigned(r.runKm - r.previousRunKm, 0), year: year - 1 })}</p>
              ) : null}
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
              {stats.map((s) => (
                <div key={s.label} className="flex min-w-0 flex-col">
                  <dt className="order-2 text-sm text-muted">{s.label}</dt>
                  <dd className="order-1 truncate font-numeric text-xl font-semibold text-ink">{s.value}</dd>
                </div>
              ))}
            </dl>
            {r.longestRun ? <p className="text-sm text-muted">{dayMonth(r.longestRun.date)} — {t("journal.year.longest")}</p> : null}
          </Card>

          <Card className="flex flex-col gap-3">
            <SectionTitle>{t("journal.year.months")}</SectionTitle>
            <MonthBars
              monthlyKm={r.monthlyKm} max={max} monthName={monthName} monthShort={monthShort}
              previousMonthlyKm={r.previousMonthlyKm}
              previousLabel={t("journal.year.monthsPreviousColumn", { year: year - 1 })}
              legend={t("journal.year.monthsPrevious", { year: year - 1 })}
              numbersLabel={t("journal.year.monthsShowNumbers")}
              monthColumnLabel={t("journal.year.monthsMonthColumn")}
            />
          </Card>

          <YearRecordsCard records={yearRecords(rows, year)} />

          <Card className="flex flex-col gap-3">
            <p className="max-w-prose text-sm text-muted">{t("journal.year.shareHint")}</p>
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={() => void share(false)}>{t("journal.year.share")}</Button>
              <Button variant="secondary" onClick={() => void share(true)}>
                {t("journal.year.download")}
              </Button>
              {status ? (
                <p className={["text-md", status.tone === "ok" ? "text-ok" : "text-bad"].join(" ")} role={status.tone === "ok" ? "status" : "alert"}>
                  {status.text}
                </p>
              ) : null}
            </div>
          </Card>
        </>
      )}
    </>
  );
}
