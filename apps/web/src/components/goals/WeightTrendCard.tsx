"use client";

import type { AdaptiveTdee } from "@wydolni/core/adaptive-tdee";
import { type WeightTrendCard as Model } from "@wydolni/core/weight-trend-card";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { fmt, fmtSigned } from "@/components/nutrition/format";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { TrendChart } from "./TrendChart";
import { dateLong } from "./ui";

function missingItems(m: AdaptiveTdee["missing"]): string {
  return [
    m.weighIns > 0 ? tp("goals.weight.missingWeighIns", m.weighIns) : null,
    m.intakeDays > 0 ? tp("goals.weight.missingIntake", m.intakeDays) : null,
    m.spanDays > 0 ? tp("goals.weight.missingSpan", m.spanDays) : null,
  ]
    .filter((x): x is string => x !== null)
    .join(", ");
}

function forecastText(f: Model["forecast"], today: string): string | null {
  switch (f.kind) {
    case "none":
      return null;
    case "reached":
      return t("goals.trends.weightTrend.forecastReached");
    case "flat":
      return t("goals.trends.weightTrend.forecastFlat");
    case "away":
      return t("goals.trends.weightTrend.forecastAway");
    case "toofar":
      return t("goals.trends.weightTrend.forecastTooFar");
    case "date":
      return t("goals.trends.weightTrend.forecastDate", { kg: fmt(f.targetKg, 1), date: dateLong(f.date, today) });
  }
}

/** Karta „Trend wagi”: wszystkie liczby z `weightTrendCard` (core), tu tylko wyświetlanie. */
export function WeightTrendCard({ model, today }: { model: Model; today: string }) {
  const kg = (v: number) => `${fmt(v, 1)} kg`;
  const forecast = forecastText(model.forecast, today);
  return (
    <Card className="flex flex-col gap-2">
      {model.status === "ready" ? (
        <TrendChart
          title={t("goals.trends.weightTrend.title")}
          days={model.series.map((p) => p.day)}
          series={[
            { label: t("goals.trends.weightTrend.legendTrend"), values: model.series.map((p) => p.trendKg), tone: "accent", style: "line" },
            { label: t("goals.trends.weightTrend.legendRaw"), values: model.series.map((p) => p.weightKg), tone: "muted", style: "dots" },
          ]}
          format={kg}
          hue="body"
        />
      ) : (
        <SectionTitle>{t("goals.trends.weightTrend.title")}</SectionTitle>
      )}
      {model.status === "thin" ? (
        <p className="text-md text-muted">{t("goals.trends.weightTrend.thin", { items: missingItems(model.missing) || "—" })}</p>
      ) : (
        <>
          {model.weeklyChangeKg !== null ? (
            <p className="font-numeric text-md text-ink">{t("goals.trends.weightTrend.weekly", { value: fmtSigned(model.weeklyChangeKg, 2) })}</p>
          ) : null}
          {model.energy ? (
            <p className="font-numeric text-md text-ink">
              {t("goals.trends.weightTrend.energy", { kcal: fmt(model.energy.kcal, 0), low: fmt(model.energy.low, 0), high: fmt(model.energy.high, 0) })}
            </p>
          ) : null}
          {forecast ? <p className="text-md text-ink">{forecast}</p> : null}
          <p className="text-sm text-muted">{t("goals.trends.weightTrend.note")}</p>
        </>
      )}
    </Card>
  );
}
