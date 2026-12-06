"use client";

import { useEffect, useState } from "react";
import { addDays, weekDates } from "@wydolni/core/calendar";
import { localDay } from "@wydolni/core/local-day";
import { mealTotals } from "@wydolni/core/meals";
import { type Observation, nutritionWeekObservations } from "@wydolni/core/week-observations";
import { MIN_LOGGED_DAYS_FOR_SUMMARY, type WeeklyNutritionSummary, type NutritionWeekDay, weeklyNutritionSummary } from "@wydolni/core/nutrition-week";
import { activeGoalEnergy, goalChangeOn } from "@wydolni/data/goal-energy";
import { RUN_SPORTS, resolveNutritionDay } from "@wydolni/data/nutrition-day";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { fmt } from "./format";
import type { DayData, Repos } from "./model";
import { SectionTitle } from "./ui";

type Props = { data: DayData; repos: Repos; health: boolean };

/** Week summary: numbers only (from @wydolni/core), neutral wording; hidden under 3 logged days. */
export function WeekSummaryCard({ data, repos, health }: Props) {
  const [summary, setSummary] = useState<{ week: string; value: WeeklyNutritionSummary | null; observations: Observation[]; logged: number; total: number } | null>(null);
  const weekKey = weekDates(data.day)[0] ?? data.day;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const dates = weekDates(data.day);
      const [from, to] = [dates[0] ?? data.day, dates[6] ?? data.day];
      const [mealsByDay, activities, prevActivities, goal] = await Promise.all([
        Promise.all(dates.map((d) => repos.nutrition.mealsForDay(d))),
        repos.nutrition.activitiesBetween(from, to),
        repos.nutrition.activitiesBetween(addDays(from, -7), addDays(from, -1)),
        health && data.goalFrom !== null ? activeGoalEnergy(repos.store, localDay()) : Promise.resolve(null),
      ]);
      let weightKg: number | null = null;
      const days: NutritionWeekDay[] = dates.map((date, i) => {
        const meals = mealsByDay[i] ?? [];
        const resolved = resolveNutritionDay({
          day: date,
          settings: data.settings,
          profile: data.profile,
          nutritionDay: data.week?.nutritionDays.find((d) => d.day === date) ?? null,
          planDays: data.planDays === null ? null : (data.week?.planDays ?? data.planDays),
          activities,
          wellness: data.wellness,
          goalKcalChange: goalChangeOn(goal, date),
          goalFrom: goal?.from ?? null,
          week: data.week,
        });
        if (meals.length > 0 && resolved.weightKg !== null) weightKg = resolved.weightKg;
        const eaten = mealTotals(meals);
        return {
          date,
          logged: meals.length > 0,
          eatenKcal: eaten.kcal,
          eatenProteinG: eaten.proteinG,
          eatenCarbsG: eaten.carbsG,
          targetKcal: resolved.target?.kcal ?? null,
          hard: resolved.kind === "quality" || resolved.kind === "long" || resolved.kind === "race",
          carbsMinG: resolved.target?.macros.carbsRangeG.min ?? null,
        };
      });
      const value = weeklyNutritionSummary(days, weightKg);
      const runList = (activities ?? []).filter((a) => RUN_SPORTS.has(a.sport));
      const km = (list: typeof runList) => list.reduce((sum, a) => sum + (a.distance_m ?? 0) / 1000, 0);
      // The previous week is comparable only once this week is over.
      const weekOver = to < localDay();
      const observations = value
        ? nutritionWeekObservations({
            summary: value,
            runs: { km: km(runList), prevKm: weekOver && prevActivities ? km(prevActivities.filter((a) => RUN_SPORTS.has(a.sport))) : null, runDays: new Set(runList.map((a) => a.local_date)).size },
          })
        : [];
      if (!cancelled) setSummary({ week: from, value, observations, logged: days.filter((d) => d.logged).length, total: days.length });
    })();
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
