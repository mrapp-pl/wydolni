"use client";

import { useEffect, useMemo, useState } from "react";
import { addDays, todayLocal } from "@wydolni/core/calendar";
import type { KeyValueStore } from "@wydolni/data";
import { loadWeekSummary, type WeekSummaryResult } from "@wydolni/data/nutrition-week-load";
import { t } from "@wydolni/ui-tokens/i18n";
import { loadDayData, nutritionReposFor } from "@/components/nutrition/model";
import { WeekPendingLine, WeekSummaryFull } from "@/components/nutrition/WeekSummaryCard";
import { Segmented } from "@/components/plan/Segmented";
import { Loading } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { SectionTitle } from "@/components/ui/SectionTitle";

type Week = "this" | "last";

/**
 * "Dieta": the athlete's weekly nutrition summary (nutrition_read; numbers from @wydolni/core as on the athlete's own
 * screen). RLS returns no meals without the permission — that is an empty week, shown as a friendly note.
 */
export function HubNutrition({ store }: { store: KeyValueStore }) {
  const repos = useMemo(() => nutritionReposFor(store), [store]);
  const [week, setWeek] = useState<Week>("this");
  const [result, setResult] = useState<{ week: Week; summary: WeekSummaryResult } | null>(null);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    const today = todayLocal();
    const day = week === "this" ? today : addDays(today, -7);
    void (async () => {
      // `health` = true: the athlete agreed to share health data with the coach in the invite (owner decision 21.12.2026).
      const data = await loadDayData(repos, day, true, false);
      return loadWeekSummary(repos.nutrition, repos.store, data, true);
    })().then(
      (summary) => {
        if (alive) setResult({ week, summary });
      },
      () => {
        if (alive) setError(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [repos, week, tick]);

  const current = result && result.week === week ? result.summary : null;
  return (
    <>
      <Card className="flex flex-col gap-4">
        <SectionTitle size="lg">{t("coachHub.nutrition.title")}</SectionTitle>
        <Segmented<Week>
          label={t("coachHub.nutrition.title")}
          value={week}
          onChange={setWeek}
          options={[
            { value: "this", label: t("coachHub.nutrition.thisWeek") },
            { value: "last", label: t("coachHub.nutrition.lastWeek") },
          ]}
        />
        {current === null ? (
          <Loading
            text={t("coachHub.hub.loading")}
            error={error}
            onRetry={() => {
              setError(false);
              setTick((n) => n + 1);
            }}
          />
        ) : current.value ? null : current.logged > 0 ? (
          <WeekPendingLine current={current} />
        ) : (
          <EmptyState icon="nutrition" text={week === "this" ? t("coachHub.nutrition.emptyAll") : t("coachHub.nutrition.empty")} />
        )}
      </Card>
      {/* The summary is its own card (cards never nest). */}
      {current?.value ? <WeekSummaryFull open title={t(week === "this" ? "coachHub.nutrition.thisWeek" : "coachHub.nutrition.lastWeek")} s={current.value} current={current} /> : null}
    </>
  );
}
