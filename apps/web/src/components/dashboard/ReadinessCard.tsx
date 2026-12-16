"use client";

import type { HrvTrend } from "@wydolni/core/signal-baseline";
import type { LoadStatus } from "@wydolni/core/training-load";
import type { TrendDay } from "@wydolni/core/trends";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ButtonLink } from "@/components/ui/Button";
import type { LongRunPlannedSession } from "@wydolni/core/long-run-day-hint";
import { longRunHint, readinessInputsHint, readinessRule, readinessSignals, readinessView, usualSignals } from "./readiness-model";
import { formatDecimalTrim } from "@wydolni/core/calculators";

/** One line: the 7-day HRV mean against the user's normal range (state and numbers from core). */
export function hrvTrendLine(trend: HrvTrend): string {
  const params = { mean: trend.mean7 ?? "", low: trend.low ?? "", high: trend.high ?? "" };
  if (trend.state === "below") return tp("dashboard.readiness.hrvTrend.below", trend.daysBelow, params);
  return t(`dashboard.readiness.hrvTrend.${trend.state === "above" ? "above" : "within"}`, params);
}

/**
 * Today's readiness (easy / normal / rest) from the user's own wellness baseline. Health data: rendered only on the
 * private panel and only when the caller has checked the health consent. The verdict is always spelled out in words.
 */
export function ReadinessCard({ days, today, recentLoad, plannedToday }: { days: readonly TrendDay[]; today: string; recentLoad?: LoadStatus | null; plannedToday?: LongRunPlannedSession | null }) {
  const view = readinessView(days, today, recentLoad);
  const signals = readinessSignals(days, today, recentLoad);
  const usual = usualSignals(days, today);
  const rule = readinessRule(days, today, recentLoad);
  const hint = readinessInputsHint(days, today);
  const longRun = longRunHint(days, today, recentLoad, plannedToday ?? null);
  return (
    <Card className="flex flex-col gap-2" aria-labelledby="readiness-title">
      <div id="readiness-title">
        <SectionTitle>{t("dashboard.readiness.title")}</SectionTitle>
      </div>
      {hint ? (
        <div className="flex flex-wrap items-center gap-2" data-testid="readiness-inputs-hint">
          <p className="text-sm text-muted">{t(`dashboard.readiness.inputsHint.${hint}`)}</p>
          <ButtonLink href="/app/zywienie" variant="secondary" size="sm">
            {t("dashboard.readiness.inputsHint.link")}
          </ButtonLink>
        </div>
      ) : null}
      {view.kind === "none" ? (
        <p className="text-sm text-muted">{t("dashboard.readiness.none")}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="min-h-6">{t(`dashboard.readiness.verdict.${view.verdict}`)}</Badge>
            <p className="text-md text-ink">{t(`dashboard.readiness.sentence.${view.verdict}`)}</p>
          </div>
          {longRun ? (
            <div className="flex flex-col gap-1 text-sm text-ink" data-testid="long-run-hint">
              <p className="font-medium">{t(`dashboard.readiness.longRun.${longRun.kind}`)}</p>
              {longRun.reasons.length > 0 ? (
                <ul className="flex list-disc flex-col gap-1 pl-5">
                  {longRun.reasons.map((code) => {
                    const values = view.reasons.find((r) => r.code === code)?.values;
                    return <li key={code}>{t(`dashboard.readiness.reasons.${code}`, { value: values?.value ?? "", baseline: values?.baseline ?? "" })}</li>;
                  })}
                </ul>
              ) : null}
            </div>
          ) : null}
          {view.confidence === "low" ? <p className="text-sm text-muted">{t("dashboard.readiness.lowConfidence")}</p> : null}
          {view.hrvTrend ? (
            <p className="text-sm text-muted" data-testid="readiness-hrv-trend">
              {hrvTrendLine(view.hrvTrend)}
            </p>
          ) : null}
          <details className="text-sm text-ink">
            <summary className="min-h-11 cursor-pointer py-3 font-medium">{t("dashboard.readiness.why")}</summary>
            {view.reasons.length === 0 ? (
              <p className="text-muted">{t("dashboard.readiness.noReasons")}</p>
            ) : (
              <ul className="flex list-disc flex-col gap-1 pl-5">
                {view.reasons.map((r) => (
                  <li key={r.code}>{t(`dashboard.readiness.reasons.${r.code}`, { value: r.values.value ?? "", baseline: r.values.baseline ?? "" })}</li>
                ))}
              </ul>
            )}
          </details>
          <details className="text-sm text-ink">
            <summary className="min-h-11 cursor-pointer py-3 font-medium">{t("dashboard.readiness.breakdown.title")}</summary>
            <ul className="flex flex-col gap-1">
              {signals.map((s) => (
                <li key={s.key}>
                  {t(s.basis === "avg7" ? "dashboard.readiness.breakdown.hrv.avg7" : `dashboard.readiness.breakdown.${s.key}.${s.state === "noData" ? "noData" : s.baseline === undefined ? "today" : "vsBaseline"}`, {
                    value: s.value ?? "",
                    baseline: s.baseline ?? "",
                  })}
                  {s.state === "flagged" ? ` — ${t("dashboard.readiness.breakdown.flagged")}` : ""}
                </li>
              ))}
            </ul>
            {rule ? (
              <p className="mt-2" data-testid="readiness-rule">
                {t("dashboard.readiness.breakdown.rule", { easyAt: rule.easyAt, restAt: rule.restAt, signals: rule.signals })}
                {rule.illness ? ` ${t("dashboard.readiness.breakdown.ruleIllness")}` : ""}
              </p>
            ) : null}
            {usual.length > 0 ? (
              <>
                <p className="mt-2 font-medium">{t("dashboard.readiness.usual.title")}</p>
                <ul className="flex flex-col gap-1">
                  {usual.map((s) => (
                    <li key={s.key}>
                      {t(`dashboard.readiness.usual.${s.key}.${s.direction ?? "noBaseline"}`, {
                        diff: s.diff === undefined ? "" : formatDecimalTrim(s.diff, 1),
                        usual: s.usual === undefined ? "" : formatDecimalTrim(s.usual, 1),
                      })}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </details>
          <p className="text-sm text-muted">{t("dashboard.readiness.note")}</p>
        </>
      )}
    </Card>
  );
}
