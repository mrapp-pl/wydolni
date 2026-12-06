import { useState } from "react";
import { View } from "react-native";
import { addDays } from "@wydolni/core/calendar";
import { consentScopedDays } from "@wydolni/core/consent-scope";
import { grantedFrom } from "@wydolni/data/consents";
import { energyPicture } from "@wydolni/core/goal-plan";
import { TREND_RANGES, type TrendMetric, type TrendRange, buildTrendSeries, tdeeEstimateView, trendInsights, weeklyBarsLabel, weeklyMeans } from "@wydolni/core/trends";
import { radius, space } from "@wydolni/ui-tokens";
import { type MessageKey, t, tp } from "@wydolni/ui-tokens/i18n";
import { goalRepos, HISTORY_DAYS } from "@/components/goals/data";
import { ConsentGate } from "@/components/legal/ConsentGate";
import { useConsents } from "@/components/legal/useConsents";
import { Chips, fmt } from "@/components/nutrition/parts";
import { useLocalData } from "@/components/plan/data";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { useAppTheme } from "@/theme";

async function load(today: string) {
  return goalRepos.trends.load(addDays(today, -HISTORY_DAYS), today, today);
}

/** Średnie tygodni jako słupki (skala od najmniejszej do największej wartości; ostatni tydzień w kolorze akcentu). */
function WeekBars({ values, label }: { values: (number | null)[]; label: string }) {
  const { c } = useAppTheme();
  const known = values.filter((v): v is number => v !== null);
  if (known.length === 0) return null;
  const min = Math.min(...known);
  const max = Math.max(...known);
  const height = (v: number) => (max === min ? 24 : 8 + ((v - min) / (max - min)) * 40);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ flexDirection: "row", alignItems: "flex-end", gap: 2, height: 48 }}>
      {values.map((v, i) => (
        <View
          key={i}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={{
            flex: 1,
            height: v === null ? 2 : height(v),
            borderRadius: radius.control / 2,
            backgroundColor: v === null ? c.line : i === values.length - 1 ? c.accent : c.muted,
          }}
        />
      ))}
    </View>
  );
}

const METRICS: { key: TrendMetric | "weightAvg"; title: () => string; format: (v: number) => string }[] = [
  { key: "weightAvg", title: () => t("goals.trends.weight"), format: (v) => `${fmt(v, 1)} kg` },
  { key: "intakeKcal", title: () => t("goals.trends.kcal"), format: (v) => `${fmt(v, 0)} kcal` },
  { key: "steps", title: () => t("goals.trends.steps"), format: (v) => fmt(v, 0) },
  { key: "sleepHours", title: () => t("goals.trends.sleep"), format: (v) => `${fmt(v, 1)} h` },
  { key: "rhr", title: () => t("goals.trends.rhr"), format: (v) => `${fmt(v, 0)} ud./min` },
  { key: "hrv", title: () => t("goals.trends.hrv"), format: (v) => `${fmt(v, 0)} ms` },
  { key: "mood", title: () => t("goals.trends.mood"), format: (v) => fmt(v, 1) },
  { key: "energy", title: () => t("goals.trends.energy"), format: (v) => fmt(v, 1) },
];

/** Trendy za zgodą na Dane o zdrowiu (waga, sen, RHR, HRV, samopoczucie). */
export default function TrendsRoute() {
  return (
    <ConsentGate purpose="health_data" screen>
      <TrendsScreen />
    </ConsentGate>
  );
}

/** Trendy (uproszczone): średnie tygodni każdego wskaźnika i zależności z danych. Kcal tylko ze zgodą żywieniową. */
function TrendsScreen() {
  const { data, today, failed, reload } = useLocalData(load);
  const { states } = useConsents();
  const [weeks, setWeeks] = useState<TrendRange>(4);
  if (!data || !today || !states) {
    return (
      <Screen>
        {failed ? <LoadErrorState onRetry={reload} /> : <LoadingState />}
      </Screen>
    );
  }
  const days = consentScopedDays(data.days, grantedFrom(states));
  const tdeePicture = energyPicture(days, data.body, today).tdee;
  const formula = tdeePicture.formula;
  const tdeeView = tdeeEstimateView(tdeePicture);
  const missingItems = [
    tdeePicture.missing.weighIns > 0 ? tp("goals.weight.missingWeighIns", tdeePicture.missing.weighIns) : null,
    tdeePicture.missing.intakeDays > 0 ? tp("goals.weight.missingIntake", tdeePicture.missing.intakeDays) : null,
    tdeePicture.missing.spanDays > 0 ? tp("goals.weight.missingSpan", tdeePicture.missing.spanDays) : null,
  ].filter((x): x is string => x !== null);
  const s = buildTrendSeries(days, { end: today, weeks, formulaTdee: formula });
  const insights = trendInsights(days.filter((d) => d.day >= s.days[0]!));

  return (
    <Screen>
      <AppText tone="muted">{t("goals.trends.lead")}</AppText>
      <Chips
        label={t("goals.trends.range")}
        value={String(weeks)}
        options={TREND_RANGES.map((w) => ({ value: String(w), label: t("goals.trends.weeks", { count: w }) }))}
        onChange={(v) => setWeeks(Number(v) as TrendRange)}
      />
      <Card>
        <AppText variant="title">{t("goals.trends.insights")}</AppText>
        {insights.length > 0 ? insights.map((i) => <AppText key={i.code}>• {i.message}</AppText>) : <AppText tone="muted">{t("goals.trends.insightsNone")}</AppText>}
        <AppText variant="caption" tone="muted">
          {t("goals.trends.insightsNote")}
        </AppText>
      </Card>
      <Card>
        <AppText variant="title">{t("goals.trends.tdeeCard.title")}</AppText>
        {tdeeView.state === "estimate" ? (
          <>
            <AppText variant="number">{t("goals.trends.tdeeCard.value", { value: fmt(tdeeView.value as number, 0) })}</AppText>
            <AppText variant="caption" tone="muted">
              {t(`goals.weight.source.${tdeeView.source}` as MessageKey)}
              {tdeeView.low !== null && tdeeView.high !== null
                ? ` · ${t("goals.weight.tdeeRange", { low: fmt(tdeeView.low, 0), high: fmt(tdeeView.high, 0) })}`
                : ""}
            </AppText>
          </>
        ) : (
          <AppText tone="muted">{t("goals.trends.tdeeCard.notEnough")}</AppText>
        )}
        {(tdeeView.source === "formula" || tdeeView.source === "none") && missingItems.length > 0 ? (
          <AppText variant="caption" tone="muted">
            {t("goals.weight.missing", { items: missingItems.join(", ") })}
          </AppText>
        ) : null}
        <AppText variant="caption" tone="muted">
          {t("goals.trends.tdeeCard.note")}
        </AppText>
      </Card>
      {METRICS.map((m) => {
        const values = m.key === "weightAvg" ? s.weightAvg7 : s.values[m.key];
        const summary = m.key === "weightAvg" ? s.summary.weightKg : s.summary[m.key];
        const weekly = weeklyMeans(values);
        return (
          <Card key={m.key}>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.sm }}>
              <AppText variant="label" style={{ flex: 1 }}>
                {m.title()}
              </AppText>
              {summary.average !== null ? <AppText variant="number">{t("goals.trends.average", { value: m.format(summary.average) })}</AppText> : null}
            </View>
            {summary.count > 0 ? (
              <WeekBars
                values={weekly}
                label={weeklyBarsLabel(weekly, {
                  format: m.format,
                  noData: "–",
                  item: (n, value) => `${n}: ${value}`,
                  whole: (weeks) => `${m.title()}: ${weeks}`,
                })}
              />
            ) : (
              <AppText tone="muted">{t("goals.trends.noData")}</AppText>
            )}
            {m.key === "weightAvg" && s.weightAvgChangeKg !== null ? (
              <AppText variant="caption" tone="muted">
                {t("goals.trends.change", { value: `${s.weightAvgChangeKg > 0 ? "+" : s.weightAvgChangeKg < 0 ? "−" : ""}${fmt(Math.abs(s.weightAvgChangeKg), 1)} kg` })}
              </AppText>
            ) : null}
          </Card>
        );
      })}
      <AppText variant="caption" tone="muted">
        {t("goals.disclaimer")}
      </AppText>
    </Screen>
  );
}
