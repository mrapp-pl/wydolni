"use client";

import { useEffect, useMemo, useState } from "react";
import type { Domain } from "@wydolni/ui-tokens";
import { addDays, todayLocal } from "@wydolni/core/calendar";
import { buildTrendSeries, type TrendDay, type TrendMetric } from "@wydolni/core/trends";
import type { KeyValueStore } from "@wydolni/data";
import { createTrendsReader } from "@wydolni/data/trends";
import { t } from "@wydolni/ui-tokens/i18n";
import { type ChartSeries, TrendChart } from "@/components/goals/TrendChart";
import { fmt } from "@/components/nutrition/format";
import { Loading } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { SectionTitle } from "@/components/ui/SectionTitle";

const WEEKS = 8;
const unit = (key: "kg" | "steps" | "h" | "bpm" | "ms") => t(`goals.trends.unit.${key}`);

/** "Zdrowie": the athlete's daily health series (wellness_read) — weight, resting HR, HRV, sleep and steps. */
export function HubHealth({ store }: { store: KeyValueStore }) {
  const reader = useMemo(() => createTrendsReader(store), [store]);
  const [data, setData] = useState<{ today: string; days: TrendDay[] } | null>(null);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    const today = todayLocal();
    // 6 days before the range for the 7-day weight average.
    reader.load(addDays(today, -(WEEKS * 7 + 6)), today, today).then(
      (res) => {
        if (alive) setData({ today, days: res.days });
      },
      () => {
        if (alive) setError(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [reader, tick]);

  if (!data) {
    return (
      <Loading
        text={t("coachHub.hub.loading")}
        error={error}
        onRetry={() => {
          setError(false);
          setTick((n) => n + 1);
        }}
      />
    );
  }
  const s = buildTrendSeries(data.days, { end: data.today, weeks: WEEKS, today: data.today });
  const charts: { metric: TrendMetric; title: string; series: ChartSeries[]; format: (v: number) => string; hue: Domain; zero?: boolean }[] = [
    {
      metric: "weightKg",
      title: t("goals.trends.weight"),
      series: [
        { label: t("goals.trends.weightAvg"), values: s.weightAvg7, tone: "accent", style: "line" },
        { label: t("goals.trends.weightLegend"), values: s.values.weightKg, tone: "muted", style: "dots" },
      ],
      format: (v) => `${fmt(v, 1)} ${unit("kg")}`,
      hue: "body",
    },
    {
      metric: "rhr",
      title: t("goals.trends.rhr"),
      series: [{ label: t("goals.trends.rhr"), values: s.values.rhr, tone: "accent", style: "line" }],
      format: (v) => `${fmt(v, 0)} ${unit("bpm")}`,
      hue: "rest",
    },
    {
      metric: "hrv",
      title: t("goals.trends.hrv"),
      series: [{ label: t("goals.trends.hrv"), values: s.values.hrv, tone: "accent", style: "line" }],
      format: (v) => `${fmt(v, 0)} ${unit("ms")}`,
      hue: "rest",
    },
    {
      metric: "sleepHours",
      title: t("goals.trends.sleep"),
      series: [{ label: t("goals.trends.sleep"), values: s.values.sleepHours, tone: "accent", style: "line" }],
      format: (v) => `${fmt(v, 1)} ${unit("h")}`,
      hue: "rest",
    },
    {
      metric: "steps",
      title: t("goals.trends.steps"),
      series: [{ label: t("goals.trends.steps"), values: s.values.steps, tone: "accent", style: "bars" }],
      format: (v) => fmt(v, 0),
      hue: "move",
      zero: true,
    },
  ];
  const withData = charts.filter((c) => s.summary[c.metric].count > 0);
  return (
    <Card className="flex flex-col gap-5">
      <SectionTitle size="lg" note={t("coachHub.health.note")}>{t("coachHub.health.title")}</SectionTitle>
      {withData.length === 0 ? (
        <EmptyState icon="trends" text={t("coachHub.health.empty")} />
      ) : (
        withData.map((c) => <TrendChart key={c.metric} title={c.title} days={s.days} series={c.series} format={c.format} hue={c.hue} zeroBased={c.zero} />)
      )}
    </Card>
  );
}
