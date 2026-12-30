"use client";

import type { LastHardSession } from "@wydolni/core/last-hard-session";
import type { AdaptDay } from "@wydolni/core/plan-adapt";
import { shortSleepBeforeHard } from "@wydolni/core/sleep-balance";
import type { HrvTrend } from "@wydolni/core/signal-baseline";
import type { LoadStatus } from "@wydolni/core/training-load";
import type { TodayAdvice } from "@wydolni/core/today-focus";
import type { TrendDay } from "@wydolni/core/trends";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ButtonLink } from "@/components/ui/Button";
import { WELLNESS_HREF } from "@/components/nutrition/focus-link";
import { readinessInputsHint, readinessRule, readinessSignals, readinessView, usualSignals } from "./readiness-model";
import { formatDecimalTrim } from "@wydolni/core/calculators";

/** One line: the 7-day HRV mean against the user's normal range (state and numbers from core). */
export function hrvTrendLine(trend: HrvTrend): string {
  const params = { mean: trend.mean7 ?? "", low: trend.low ?? "", high: trend.high ?? "" };
  if (trend.state === "below") return tp("dashboard.readiness.hrvTrend.below", trend.daysBelow, params);
  return t(`dashboard.readiness.hrvTrend.${trend.state === "above" ? "above" : "within"}`, params);
}

/** One muted line: how long ago the last long or hard session ended (hours and day from core). */
export function lastHardLine(s: LastHardSession): string {
  const day = s.daysAgo === 0 ? "today" : s.daysAgo === 1 ? "yesterday" : "weekday";
  const params = { minutes: s.durationMin, weekday: t(`plan.weekday.d${s.weekday}` as MessageKey) };
  return s.hoursAgo === null ? t(`dashboard.readiness.lastHard.${day}NoHours`, params) : t(`dashboard.readiness.lastHard.${day}`, { ...params, hours: s.hoursAgo });
}

/**
 * Today's readiness in one sentence (`advice` comes from core `todayAdvice`, so it fits the session above it); where it
 * comes from is folded. Health data: rendered only on the private panel and only when the caller has checked the health
 * consent. The verdict is always spelled out in words.
 */
export function ReadinessCard({ days, today, recentLoad, advice, plannedToday, lastHard }: { days: readonly TrendDay[]; today: string; recentLoad?: LoadStatus | null; lastHard?: LastHardSession | null; plannedToday?: Pick<AdaptDay, "kind" | "unit"> | null; advice: Pick<TodayAdvice, "sentence" | "tellCoach"> }) {
  const view = readinessView(days, today, recentLoad);
  if (view.kind === "none" || !advice.sentence) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 text-sm text-muted">{t("dashboard.readiness.none")}</p>
        <ButtonLink href={WELLNESS_HREF} variant="secondary" size="sm">
          {t("dashboard.readiness.inputsHint.link")}
        </ButtonLink>
      </Card>
    );
  }
  const shortSleep = shortSleepBeforeHard(plannedToday, days, today, view.verdict);
  const signals = readinessSignals(days, today, recentLoad);
  const usual = usualSignals(days, today);
  const rule = readinessRule(days, today, recentLoad);
  const hint = readinessInputsHint(days, today);
  const { verdict, context } = advice.sentence;
  return (
    <Card className="flex flex-col gap-1" aria-labelledby="readiness-title">
      <SectionTitle id="readiness-title" action={<Badge className="min-h-6">{t(`dashboard.readiness.verdict.${verdict}`)}</Badge>}>
        {t("dashboard.readiness.title")}
      </SectionTitle>
      <p className="text-md text-ink" data-testid="readiness-advice">
        {t(`dashboard.readiness.advice.${verdict}.${context}` as MessageKey)}
        {advice.tellCoach ? ` ${t("dashboard.readiness.tellCoach")}` : ""}
      </p>
      {shortSleep ? (
        <p className="text-sm text-ink" data-testid="readiness-short-sleep">
          {t("dashboard.readiness.shortSleepHard", { slept: formatDecimalTrim(shortSleep.sleptHours, 1), usual: formatDecimalTrim(shortSleep.usualHours, 1) })}
        </p>
      ) : null}
      {lastHard ? (
        <p className="text-sm text-muted" data-testid="readiness-last-hard">
          {lastHardLine(lastHard)}
        </p>
      ) : null}
      {view.confidence === "low" ? <p className="text-sm text-muted">{t("dashboard.readiness.lowConfidence")}</p> : null}
      <details className="text-sm text-ink">
        <summary className="min-h-11 cursor-pointer py-3 font-medium">{t("dashboard.readiness.details")}</summary>
        <div className="flex flex-col gap-3">
          {view.reasons.length === 0 ? (
            <p className="text-muted">{t("dashboard.readiness.noReasons")}</p>
          ) : (
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {view.reasons.map((r) => (
                <li key={r.code}>{t(`dashboard.readiness.reasons.${r.code}`, { value: r.values.value ?? "", baseline: r.values.baseline ?? "" })}</li>
              ))}
            </ul>
          )}
          {view.hrvTrend ? (
            <p className="text-muted" data-testid="readiness-hrv-trend">
              {hrvTrendLine(view.hrvTrend)}
            </p>
          ) : null}
          <div className="flex flex-col gap-1">
            <h3 className="font-medium">{t("dashboard.readiness.breakdown.title")}</h3>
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
              <p data-testid="readiness-rule">
                {t("dashboard.readiness.breakdown.rule", { easyAt: rule.easyAt, restAt: rule.restAt, signals: rule.signals })}
                {rule.illness ? ` ${t("dashboard.readiness.breakdown.ruleIllness")}` : ""}
              </p>
            ) : null}
          </div>
          {usual.length > 0 ? (
            <div className="flex flex-col gap-1">
              <h3 className="font-medium">{t("dashboard.readiness.usual.title")}</h3>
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
            </div>
          ) : null}
          {hint ? (
            <div className="flex flex-wrap items-center gap-2" data-testid="readiness-inputs-hint">
              <p className="text-muted">{t(`dashboard.readiness.inputsHint.${hint}`)}</p>
              <ButtonLink href={WELLNESS_HREF} variant="secondary" size="sm">
                {t("dashboard.readiness.inputsHint.link")}
              </ButtonLink>
            </div>
          ) : null}
          <p className="text-muted">{t("dashboard.readiness.note")}</p>
        </div>
      </details>
    </Card>
  );
}
