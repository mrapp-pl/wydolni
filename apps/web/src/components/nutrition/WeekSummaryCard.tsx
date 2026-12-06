"use client";

import { useEffect, useState } from "react";
import { weekDates } from "@wydolni/core/calendar";
import { MIN_LOGGED_DAYS_FOR_SUMMARY } from "@wydolni/core/nutrition-week";
import { type WeekSummaryResult, loadWeekSummary } from "@wydolni/data/nutrition-week-load";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { fmt } from "./format";
import type { DayData, Repos } from "./model";
import { SectionTitle } from "./ui";

type Props = { data: DayData; repos: Repos; health: boolean };

/** Week summary: numbers only (from @wydolni/core), neutral wording; hidden under 3 logged days. */
export function WeekSummaryCard({ data, repos, health }: Props) {
  const [summary, setSummary] = useState<WeekSummaryResult | null>(null);
  const weekKey = weekDates(data.day)[0] ?? data.day;

  useEffect(() => {
    let cancelled = false;
    void loadWeekSummary(repos.nutrition, repos.store, data, health).then((r) => {
      if (!cancelled) setSummary(r);
    });
    return () => {
      cancelled = true;
    };
  }, [repos, data, health]);

  const current = summary && summary.week === weekKey ? summary : null;
  const s = current?.value ?? null;
  // 1–2 logged days: say so neutrally instead of drawing conclusions (an empty day is "not logged", not a failure).
  if (!s && current && current.logged > 0) {
    return (
      <Card className="flex flex-col gap-2" aria-labelledby="week-summary-title">
        <SectionTitle id="week-summary-title">{t("nutrition.weekSummary.title")}</SectionTitle>
        <p className="text-sm text-ink">{t("nutrition.weekSummary.notEnough", { logged: current.logged, total: current.total, min: MIN_LOGGED_DAYS_FOR_SUMMARY })}</p>
      </Card>
    );
  }
  if (!s) return null;

  const diff = s.avgDiffKcal === null ? null : Math.round(s.avgDiffKcal);
  const lines = [
    s.avgTargetKcal !== null
      ? t("nutrition.weekSummary.avgKcal", { kcal: fmt(s.avgKcal, 0), target: fmt(s.avgTargetKcal, 0) })
      : t("nutrition.weekSummary.avgKcalNoTarget", { kcal: fmt(s.avgKcal, 0) }),
    diff === null ? null : Math.abs(diff) < 50 ? t("nutrition.weekSummary.diffOn") : diff > 0 ? t("nutrition.weekSummary.diffOver", { kcal: fmt(diff, 0) }) : t("nutrition.weekSummary.diffUnder", { kcal: fmt(-diff, 0) }),
    s.avgProteinGPerKg === null ? null : t("nutrition.weekSummary.protein", { value: fmt(s.avgProteinGPerKg, 1) }),
    s.hardDays === null ? null : t("nutrition.weekSummary.hardDays", { met: s.hardDays.met, total: s.hardDays.total }),
  ].filter((l): l is string => l !== null);

  return (
    <Card className="flex flex-col gap-2" aria-labelledby="week-summary-title">
      <SectionTitle id="week-summary-title">{t("nutrition.weekSummary.title")}</SectionTitle>
      <p className="text-xl font-semibold text-ink">{t("nutrition.weekSummary.logged", { logged: s.loggedDays, total: s.totalDays })}</p>
      <ul className="flex flex-col gap-1 text-sm text-ink">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      {current && current.observations.length > 0 ? (
        <>
          <h3 className="text-sm font-semibold text-ink">{t("nutrition.weekSummary.observations")}</h3>
          <ul className="flex flex-col gap-1 text-sm text-ink">
            {current.observations.map((o) => (
              <li key={o.rule}>{t(`nutrition.weekSummary.obs.${o.rule}`, o.params)}</li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="text-sm text-muted">{t("nutrition.weekSummary.note")}</p>
    </Card>
  );
}
