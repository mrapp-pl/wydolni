import { useState } from "react";
import { readinessBreakdown, readinessRuleView, readinessView } from "@wydolni/core/readiness";
import { readinessInputsCheck } from "@wydolni/core/readiness-inputs";
import { signalVsBaseline } from "@wydolni/core/signal-baseline";
import { formatDayLabel } from "@wydolni/core/calendar";
import type { LastHardSession } from "@wydolni/core/last-hard-session";
import type { LoadStatus } from "@wydolni/core/training-load";
import type { WellnessRow } from "@wydolni/core/wellness";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatDecimalTrim } from "@wydolni/core/calculators";

/**
 * Today's readiness (easy / normal / rest) from the user's own wellness baseline. Health data: the caller renders it
 * only with the health consent. The verdict is always spelled out in words, never colour only.
 */
export function ReadinessCard({
  rows,
  today,
  recentLoad,
  lastHard = null,
}: {
  rows: WellnessRow[];
  today: string;
  recentLoad?: LoadStatus | null;
  /** from core `lastHardSession` — a plain fact, shown as one muted line */
  lastHard?: LastHardSession | null;
}) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const view = readinessView(rows, today, recentLoad);
  const signals = readinessBreakdown(rows, today, recentLoad) ?? [];
  const rule = readinessRuleView(rows, today, recentLoad);
  const inputs = readinessInputsCheck(rows, today);
  const hint = inputs.suggest === null ? null : inputs.allMissing ? "none" : inputs.suggest;
  const usual = signalVsBaseline(rows, today).filter((s) => s.state !== "noToday");
  return (
    <Card>
      <AppText variant="title">{t("dashboard.readiness.title")}</AppText>
      {hint ? <AppText tone="muted">{t(`dashboard.readiness.inputsHint.${hint}`)}</AppText> : null}
      {lastHard ? (
        <AppText tone="muted">
          {t("dashboard.readiness.lastHard", {
            day: formatDayLabel(lastHard.day, { weekday: "long" }),
            hours: lastHard.hoursAgo,
            minutes: lastHard.durationMin,
          })}
        </AppText>
      ) : null}
      {view.kind === "none" ? (
        <AppText tone="muted">{t("dashboard.readiness.none")}</AppText>
      ) : (
        <>
          <Badge>{t(`dashboard.readiness.verdict.${view.verdict}`)}</Badge>
          <AppText>{t(`dashboard.readiness.sentence.${view.verdict}`)}</AppText>
          {view.confidence === "low" ? <AppText tone="muted">{t("dashboard.readiness.lowConfidence")}</AppText> : null}
          <Button label={t("dashboard.readiness.why")} variant="secondary" onPress={() => setOpen((v) => !v)} />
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
          <Button label={t("dashboard.readiness.breakdown.title")} variant="secondary" onPress={() => setShowAll((v) => !v)} />
          {showAll
            ? signals.map((sig) => (
                <AppText key={sig.key}>
                  • {t(`dashboard.readiness.breakdown.${sig.key}.${sig.state === "noData" ? "noData" : sig.baseline === undefined ? "today" : "vsBaseline"}`, {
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
