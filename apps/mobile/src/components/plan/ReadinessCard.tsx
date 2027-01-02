import { useState } from "react";
import { View } from "react-native";
import type { LastHardSession } from "@wydolni/core/last-hard-session";
import { type LongRunPlannedSession, longRunDayHint } from "@wydolni/core/long-run-day-hint";
import { shortSleepBeforeHard } from "@wydolni/core/sleep-balance";
import { readiness, readinessBreakdown, readinessRuleView, readinessView } from "@wydolni/core/readiness";
import { readinessInputsCheck } from "@wydolni/core/readiness-inputs";
import { type HrvTrend, signalVsBaseline } from "@wydolni/core/signal-baseline";
import type { LoadStatus } from "@wydolni/core/training-load";
import type { WellnessRow } from "@wydolni/core/wellness";
import { space } from "@wydolni/ui-tokens";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { IconTile } from "@/components/ui/IconTile";
import { TextLink } from "@/components/ui/TextLink";
import { Card } from "@/components/ui/Card";
import { formatDecimalTrim } from "@wydolni/core/calculators";

/** One line: the 7-day HRV mean against the user's normal range (same texts as the web card). */
function hrvTrendLine(trend: HrvTrend): string {
  const params = { mean: trend.mean7 ?? "", low: trend.low ?? "", high: trend.high ?? "" };
  if (trend.state === "below") return tp("dashboard.readiness.hrvTrend.below", trend.daysBelow, params);
  return t(`dashboard.readiness.hrvTrend.${trend.state === "above" ? "above" : "within"}`, params);
}

/** One muted line: how long ago the last long or hard session ended (same texts as the web card; hours and day come from core). */
export function lastHardLine(s: LastHardSession): string {
  const day = s.daysAgo === 0 ? "today" : s.daysAgo === 1 ? "yesterday" : "weekday";
  const params = { minutes: s.durationMin, weekday: t(`plan.weekday.d${s.weekday}` as MessageKey) };
  return s.hoursAgo === null ? t(`dashboard.readiness.lastHard.${day}NoHours`, params) : t(`dashboard.readiness.lastHard.${day}`, { ...params, hours: s.hoursAgo });
}

/**
 * Today's readiness (easy / normal / rest) from the user's own wellness baseline. Health data: the caller renders it
 * only with the health consent. The verdict is always spelled out in words, never colour only.
 */
export function ReadinessCard({ rows, today, recentLoad, plannedToday, lastHard }: { rows: WellnessRow[]; today: string; recentLoad?: LoadStatus | null; plannedToday?: LongRunPlannedSession | null; lastHard?: LastHardSession | null }) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const view = readinessView(rows, today, recentLoad);
  const signals = readinessBreakdown(rows, today, recentLoad) ?? [];
  const rule = readinessRuleView(rows, today, recentLoad);
  const inputs = readinessInputsCheck(rows, today);
  const hint = inputs.suggest === null ? null : inputs.allMissing ? "none" : inputs.suggest;
  // Long-run day hint (#1894): same core output as the web card; null unless today is a planned long run with enough data.
  const longRun = longRunDayHint(plannedToday ?? null, readiness(rows, today, recentLoad));
  // Short sleep before a hard session: one calm line from core, from the user's own nights, only next to a "normal" verdict.
  const shortSleep = view.kind === "ready" ? shortSleepBeforeHard(plannedToday ?? null, rows.map((r) => ({ day: r.day, sleepHours: typeof r.sleep_minutes === "number" ? r.sleep_minutes / 60 : null })), today, view.verdict) : null;
  const usual = signalVsBaseline(rows, today).filter((s) => s.state !== "noToday");
  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <IconTile icon="today" domain="rest" size={44} />
        <View style={{ flex: 1 }}>
          <AppText variant="caption" tone="muted">{t("dashboard.readiness.title")}</AppText>
          {view.kind === "ready" ? <AppText variant="heading">{t(`dashboard.readiness.verdict.${view.verdict}`)}</AppText> : null}
        </View>
      </View>
      {hint ? <AppText tone="muted">{t(`dashboard.readiness.inputsHint.${hint}`)}</AppText> : null}
      {view.kind === "none" ? (
        <AppText tone="muted">{t("dashboard.readiness.none")}</AppText>
      ) : (
        <>
          <AppText>{t(`dashboard.readiness.sentence.${view.verdict}`)}</AppText>
          {longRun ? (
            <View>
              <AppText>{t(`dashboard.readiness.longRun.${longRun.kind}`)}</AppText>
              {longRun.reasons.map((code) => {
                const values = view.reasons.find((r) => r.code === code)?.values;
                return <AppText key={code}>• {t(`dashboard.readiness.reasons.${code}`, { value: values?.value ?? "", baseline: values?.baseline ?? "" })}</AppText>;
              })}
            </View>
          ) : null}
          {shortSleep ? <AppText>{t("dashboard.readiness.shortSleepHard", { slept: formatDecimalTrim(shortSleep.sleptHours, 1), usual: formatDecimalTrim(shortSleep.usualHours, 1) })}</AppText> : null}
          {lastHard ? <AppText tone="muted">{lastHardLine(lastHard)}</AppText> : null}
          {view.confidence === "low" ? <AppText tone="muted">{t("dashboard.readiness.lowConfidence")}</AppText> : null}
          {view.hrvTrend ? <AppText tone="muted">{hrvTrendLine(view.hrvTrend)}</AppText> : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: space.xl }}>
            <TextLink variant="label" label={t("dashboard.readiness.why")} expanded={open} onPress={() => setOpen((v) => !v)} />
            <TextLink variant="label" label={t("dashboard.readiness.breakdown.title")} expanded={showAll} onPress={() => setShowAll((v) => !v)} />
          </View>
          {open ? (
            view.reasons.length === 0 ? (
              <AppText tone="muted">{t("dashboard.readiness.noReasons")}</AppText>
            ) : (
              view.reasons.map((r) => (
                <AppText key={r.code}>
                  • {t(`dashboard.readiness.reasons.${r.code}`, { value: r.values.value ?? "", baseline: r.values.baseline ?? "" })}
                </AppText>
              ))
            )
          ) : null}
          {showAll
            ? signals.map((sig) => (
                <AppText key={sig.key}>
                  • {t(sig.basis === "avg7" ? "dashboard.readiness.breakdown.hrv.avg7" : `dashboard.readiness.breakdown.${sig.key}.${sig.state === "noData" ? "noData" : sig.baseline === undefined ? "today" : "vsBaseline"}`, {
                    value: sig.value ?? "",
                    baseline: sig.baseline ?? "",
                  })}
                  {sig.state === "flagged" ? ` — ${t("dashboard.readiness.breakdown.flagged")}` : ""}
                </AppText>
              ))
            : null}
          {showAll && rule ? (
            <AppText>
              {t("dashboard.readiness.breakdown.rule", { easyAt: rule.easyAt, restAt: rule.restAt, signals: rule.signals })}
              {rule.illness ? ` ${t("dashboard.readiness.breakdown.ruleIllness")}` : ""}
            </AppText>
          ) : null}
          {showAll && usual.length > 0 ? (
            <>
              <AppText accessibilityRole="header">{t("dashboard.readiness.usual.title")}</AppText>
              {usual.map((s) => (
                <AppText key={s.key}>
                  • {t(`dashboard.readiness.usual.${s.key}.${s.direction ?? "noBaseline"}`, { diff: s.diff === undefined ? "" : formatDecimalTrim(s.diff, 1), usual: s.usual === undefined ? "" : formatDecimalTrim(s.usual, 1) })}
                </AppText>
              ))}
            </>
          ) : null}
          <AppText tone="muted" variant="caption">{t("dashboard.readiness.note")}</AppText>
        </>
      )}
    </Card>
  );
}
