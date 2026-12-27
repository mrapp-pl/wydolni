import Link from "next/link";
import type { ReactNode } from "react";
import { formatKm } from "@wydolni/core/plan-week";
import type { YearReview } from "@wydolni/core/year-review";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { fmt, fmtSigned } from "@/components/nutrition/format";
import { dayMonth } from "@/components/plan/format";
import { Metric, MetricList } from "@/components/ui/Metric";

export const monthName = (m: number) => t(`plan.monthName.m${m}` as MessageKey);

/** Link to one of the user's own runs; plain text when the row has no id. */
function RunLink({ id, label, children }: { id: string | null; label: string; children: string }) {
  if (!id) return children;
  return (
    <Link
      href={`/app/dziennik/${id}`}
      aria-label={`${label}, ${children}`}
      className="inline-flex items-center font-semibold text-accent underline underline-offset-2 pointer-coarse:min-h-11"
    >
      {children}
    </Link>
  );
}

/** Numbers of the year on the screen. The longest and the hilliest run open that run; the climb is compared with the previous year. */
export function YearStats({ review: r }: { review: YearReview }) {
  const tiles: { value: string; unit?: string; label: string; hint?: ReactNode }[] = [
    { value: String(r.runs), label: t("journal.year.runs") },
    { value: fmt(r.hours, 0), label: t("journal.year.hours") },
    { value: String(r.activeDays), label: t("journal.year.activeDays") },
    { value: String(r.longestWeekStreak), label: t("journal.year.streak") },
  ];
  if (r.longestRun) {
    const label = t("journal.year.longest");
    tiles.push({ value: formatKm(r.longestRun.km), unit: "km", label, hint: <RunLink id={r.longestRun.id} label={label}>{dayMonth(r.longestRun.date)}</RunLink> });
  }
  if (r.bestMonth) tiles.push({ value: monthName(r.bestMonth.month), label: t("journal.year.bestMonth") });
  if (r.elevationM > 0) {
    tiles.push({
      value: fmt(r.elevationM, 0),
      label: t("journal.year.elevation"),
      hint: r.previousElevationM === null ? undefined : t("journal.year.climbVsPrevious", { delta: fmtSigned(r.elevationM - r.previousElevationM, 0), year: r.year - 1 }),
    });
  }
  if (r.biggestClimb) {
    const label = t("journal.year.biggestClimb");
    const hint = t("journal.year.biggestClimbHint", { date: dayMonth(r.biggestClimb.date) });
    tiles.push({ value: fmt(r.biggestClimb.gainM, 0), unit: "m", label, hint: <RunLink id={r.biggestClimb.id} label={label}>{hint}</RunLink> });
  }
  return (
    <MetricList cols={tiles.length > 6 ? 4 : "auto"}>
      {tiles.map((s) => (
        <Metric key={s.label} label={s.label} value={s.value} unit={s.unit} hint={s.hint} />
      ))}
    </MetricList>
  );
}

/**
 * The six numbers drawn on the share image: totals and training only, no dates, ids, names or health data.
 * The year's climbing takes the active-days slot when there is any (#2249).
 */
export function yearImageStats(r: YearReview): { value: string; label: string }[] {
  return [
    { value: String(r.runs), label: t("journal.year.runs") },
    { value: fmt(r.hours, 0), label: t("journal.year.hours") },
    ...(r.longestRun ? [{ value: `${formatKm(r.longestRun.km)} km`, label: t("journal.year.longest") }] : []),
    ...(r.bestMonth ? [{ value: monthName(r.bestMonth.month), label: t("journal.year.bestMonth") }] : []),
    { value: String(r.longestWeekStreak), label: t("journal.year.streak") },
    r.elevationM > 0 ? { value: fmt(r.elevationM, 0), label: t("journal.year.elevation") } : { value: String(r.activeDays), label: t("journal.year.activeDays") },
  ];
}
