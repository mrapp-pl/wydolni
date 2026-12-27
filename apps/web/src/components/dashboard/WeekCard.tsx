"use client";

import Link from "next/link";
import { formatKm } from "@wydolni/core/plan-week";
import type { ComplianceStatus } from "@wydolni/core/week-recap";
import { planDayKm } from "@wydolni/data/plan";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { fmt } from "@/components/nutrition/format";
import { dayLabel, weekdayShort } from "@/components/plan/format";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { Columns, ColumnsLegend, type ColumnDatum } from "./charts";
import { currentWeekRecap, weekSummary, type DashboardData } from "./model";

/** Kolor kropki zgodności — zawsze z opisem słownym w dymku i w tabeli dla czytników. */
const DOT: Record<ComplianceStatus, string> = {
  good: "bg-ok",
  close: "bg-warn",
  off: "bg-bad",
  missed: "bg-bad",
  skipped: "bg-lane border border-line",
  extra: "border-2 border-ok bg-transparent",
  pending: "bg-lane border border-muted/50",
  none: "bg-transparent",
};

/** A day without a run but with another finished training is not a free day. */
const dayStatusText = (date: string, status: ComplianceStatus, trainedDates: readonly string[]) =>
  t(`dashboard.week.status.${status === "none" && trainedDates.includes(date) ? "trained" : status}`);

/** Kropki zgodności dzień po dniu, w siatce kolumn wykresu. */
export function ComplianceDots({ statuses, labels = false, trainedDates = [] }: { statuses: { date: string; status: ComplianceStatus }[]; labels?: boolean; trainedDates?: readonly string[] }) {
  return (
    <ul className="grid" style={{ gridTemplateColumns: `repeat(${statuses.length}, minmax(0, 1fr))` }} aria-hidden="true">
      {statuses.map((s) => (
        <li key={s.date} className="flex flex-col items-center gap-1" title={`${dayLabel(s.date)}: ${dayStatusText(s.date, s.status, trainedDates)}`}>
          <span className={["block size-2.5 rounded-full", DOT[s.status]].join(" ")} />
          {labels ? <span className="text-xs text-muted">{weekdayShort(s.date).replace(".", "")}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** Tabela z tymi samymi liczbami co wykres — dla czytników ekranu (wykres ma dymki tylko dla wzroku). */
export function HiddenTable({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  // sr-only na samej tabeli nie przycina kolumn (układ tabeli) — strona wystawała na telefonie; ukrywamy kontener.
  return (
    <div className="sr-only">
      <table>
      <caption>{caption}</caption>
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row[0]}>
            {row.map((cell, i) => (
              <td key={i}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

/** Tydzień biegowy: km zrobione na tle planu, dzień po dniu, i podsumowanie w jednej linii. */
export function RunWeekCard({ data, today }: { data: DashboardData; today: string }) {
  const numbers = weekSummary(data);
  const recap = currentWeekRecap(data, today);
  const hasDots = recap.statuses.some((s) => s.status !== "none");
  const planned = new Map<string, number>();
  for (const row of data.days) {
    if (row.status !== "skipped") planned.set(row.day, (planned.get(row.day) ?? 0) + planDayKm(row));
  }
  const done = new Map(data.executed.map((e) => [e.date, e.distanceKm]));

  const columns: ColumnDatum[] = data.week.map((day) => {
    const p = planned.get(day) ?? 0;
    const d = done.get(day) ?? 0;
    const label = dayLabel(day);
    const tip =
      d > 0 && p > 0
        ? t("dashboard.week.dayTip", { day: label, done: formatKm(d), planned: formatKm(p) })
        : d > 0
          ? t("dashboard.week.dayTipDone", { day: label, done: formatKm(d) })
          : p > 0
            ? t("dashboard.week.dayTipPlanned", { day: label, planned: formatKm(p) })
            : t(data.trainedDates.includes(day) ? "dashboard.week.dayTipTrained" : "dashboard.week.dayTipRest", { day: label });
    return { key: day, label: weekdayShort(day).replace(".", ""), value: d > 0 ? d : null, planned: p > 0 ? p : null, current: day === today, tip };
  });

  const parts = [
    numbers.sessions > 0 ? t("dashboard.week.sessions", { done: numbers.doneSessions, total: numbers.sessions }) : null,
    numbers.quality > 0 ? tp("dashboard.week.quality", numbers.quality) : null,
    recap.compliancePct !== null ? t("dashboard.week.compliance", { pct: recap.compliancePct }) : null,
  ].filter(Boolean);

  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle
        action={
          <span className="text-sm text-muted">
            <span className="font-semibold text-ink">
              {numbers.plannedKm > 0
                ? t("dashboard.week.summary", { done: formatKm(numbers.doneKm), planned: formatKm(numbers.plannedKm) })
                : t("dashboard.week.summaryNoPlan", { done: formatKm(numbers.doneKm) })}
            </span>
            {parts.length > 0 ? ` · ${parts.join(" · ")}` : ""}
          </span>
        }
      >
        {t("dashboard.week.title")}
      </SectionTitle>
      <Columns domain="move" columns={columns} height={120} />
      {hasDots ? <ComplianceDots statuses={recap.statuses} trainedDates={data.trainedDates} /> : null}
      {numbers.plannedKm > 0 ? <ColumnsLegend domain="move" done={t("dashboard.week.legendDone")} planned={t("dashboard.week.legendPlanned")} /> : null}
      {recap.compliancePct !== null ? <p className="text-xs text-muted">{t("dashboard.week.legend")}</p> : null}
      <Link href="/app/tydzien" className="-my-2 flex min-h-10 pointer-coarse:min-h-11 w-fit items-center gap-1 text-sm font-medium text-accent hover:underline">
        {t("dashboard.week.title")}&nbsp;<span aria-hidden="true">→</span>
      </Link>
      <HiddenTable
        caption={t("dashboard.week.title")}
        head={[t("dashboard.week.colDay"), t("dashboard.week.colPlanned"), t("dashboard.week.colDone"), t("dashboard.week.colCompliance")]}
        rows={data.week.map((day, i) => [
          dayLabel(day),
          formatKm(planned.get(day) ?? 0),
          formatKm(done.get(day) ?? 0),
          dayStatusText(day, recap.statuses[i]?.status ?? "none", data.trainedDates),
        ])}
      />
    </Card>
  );
}

/** Tydzień w trybie lifestyle: kroki z ostatnich 7 dni z linią celu. */
export function StepsWeekCard({ days, target, today }: { days: { day: string; steps: number | null }[]; target: number | null; today: string }) {
  const logged = days.filter((d): d is { day: string; steps: number } => d.steps !== null);
  const average = logged.length > 0 ? logged.reduce((sum, d) => sum + d.steps, 0) / logged.length : null;
  const columns: ColumnDatum[] = days.map(({ day, steps }) => ({
    key: day,
    label: weekdayShort(day).replace(".", ""),
    value: steps,
    current: day === today,
    tip: steps !== null ? t("dashboard.week.stepsTip", { day: dayLabel(day), steps: fmt(steps, 0) }) : t("dashboard.week.stepsNone", { day: dayLabel(day) }),
  }));
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle
        action={
          average !== null ? (
            <span className="text-sm text-muted">
              <span className="font-semibold text-ink">{t("dashboard.tiles.steps.avg", { steps: fmt(average, 0) })}</span>
            </span>
          ) : null
        }
      >
        {t("dashboard.week.steps")}
      </SectionTitle>
      <Columns
        domain="move"
        columns={columns}
        height={120}
        target={target}
        {...(target !== null ? { targetLabel: t("dashboard.week.stepsGoalLine", { steps: fmt(target, 0) }) } : {})}
      />
      <HiddenTable
        caption={t("dashboard.week.steps")}
        head={[t("dashboard.week.colDay"), t("dashboard.week.colSteps")]}
        rows={days.map(({ day, steps }) => [dayLabel(day), steps !== null ? fmt(steps, 0) : "—"])}
      />
    </Card>
  );
}
