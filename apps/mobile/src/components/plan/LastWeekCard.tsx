import { View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { formatKm } from "@wydolni/core/plan-week";
import { complianceMark, type ComplianceStatus, type LastWeekRecapView } from "@wydolni/core/week-recap";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAppTheme } from "@/theme";
import { dayLabel, weekdayShort } from "./format";
import { formatDecimalTrim } from "@wydolni/core/calculators";

const fmt1 = (n: number) => formatDecimalTrim(n, 1);
const signed = (n: number) => (n > 0 ? `+${fmt1(n)}` : n < 0 ? `−${fmt1(Math.abs(n))}` : fmt1(0));

/**
 * "Last week" on the phone Today screen (Mon–Wed): same numbers and wording as the web card, all computed in core
 * (`lastWeekRecapView`). Recovery and weight come only when the caller passed health data (health consent).
 */
export function LastWeekCard({ view, onOpenPlan }: { view: LastWeekRecapView; onOpenPlan: () => void }) {
  const { c } = useAppTheme();
  const { recap, streak, recovery, weightChangeKg, hint } = view;
  const dot = (status: ComplianceStatus) => {
    const base = { width: 16, height: 16, borderRadius: 8, alignItems: "center" as const, justifyContent: "center" as const };
    switch (status) {
      case "good": return { ...base, backgroundColor: c.ok };
      case "close": return { ...base, backgroundColor: c.warn };
      case "off":
      case "missed": return { ...base, backgroundColor: c.bad };
      case "extra": return { ...base, borderWidth: 2, borderColor: c.ok };
      case "skipped":
      case "pending": return { ...base, backgroundColor: c.lane, borderWidth: 1, borderColor: c.line };
      default: return base;
    }
  };
  const delta = recap.previousKm !== null && recap.previousKm > 0 ? recap.doneKm - recap.previousKm : null;
  const recoveryParts = recovery
    ? [
        recovery.rhr !== null
          ? recovery.rhrBaseline !== null
            ? t("dashboard.lastWeek.rhr", { value: recovery.rhr, base: recovery.rhrBaseline })
            : t("dashboard.lastWeek.rhrNoBase", { value: recovery.rhr })
          : null,
        recovery.hrv !== null
          ? recovery.hrvBaseline !== null
            ? t("dashboard.lastWeek.hrv", { value: recovery.hrv, base: recovery.hrvBaseline })
            : t("dashboard.lastWeek.hrvNoBase", { value: recovery.hrv })
          : null,
        recovery.sleepH !== null ? t("dashboard.lastWeek.sleep", { value: fmt1(recovery.sleepH) }) : null,
        weightChangeKg !== null ? t("dashboard.lastWeek.weight", { delta: signed(weightChangeKg) }) : null,
        recovery.basedOnDays !== null ? t("dashboard.lastWeek.recoveryBasis", { days: recovery.basedOnDays }) : null,
      ].filter((x): x is string => x !== null)
    : weightChangeKg !== null
      ? [t("dashboard.lastWeek.weight", { delta: signed(weightChangeKg) })]
      : [];
  return (
    <Card>
      <AppText variant="title">{t("dashboard.lastWeek.title")}</AppText>
      <AppText variant="numberLarge">
        {recap.plannedKm > 0
          ? t("dashboard.lastWeek.kmOfPlan", { done: formatKm(recap.doneKm), planned: formatKm(recap.plannedKm) })
          : t("dashboard.lastWeek.km", { done: formatKm(recap.doneKm) })}
      </AppText>
      {delta !== null ? <AppText tone="muted">{t("dashboard.lastWeek.vsPrevious", { delta: signed(delta) })}</AppText> : null}
      <View
        accessible
        accessibilityLabel={recap.statuses.map((s) => `${dayLabel(s.date)}: ${t(`dashboard.week.status.${s.status}`)}`).join(", ")}
        style={{ flexDirection: "row", justifyContent: "space-between" }}
      >
        {recap.statuses.map((s) => (
          <View key={s.date} style={{ alignItems: "center", gap: space.xs, flex: 1 }}>
            <View style={dot(s.status)}>
              <AppText variant="caption" style={{ fontSize: 10, lineHeight: 12, fontWeight: "700", color: s.status === "extra" ? c.ok : c.ink }}>
                {complianceMark(s.status)}
              </AppText>
            </View>
            <AppText variant="caption" tone="muted">{weekdayShort(s.date).replace(".", "")}</AppText>
          </View>
        ))}
      </View>
      <AppText variant="caption" tone="muted">{t("dashboard.lastWeek.marksLegend")}</AppText>
      <View style={{ gap: space.xs }}>
        <AppText tone="muted">
          {recap.plannedSessions > 0
            ? tp("dashboard.lastWeek.sessions", recap.plannedSessions, { done: recap.doneSessions })
            : tp("dashboard.lastWeek.sessionsNoPlan", recap.doneSessions)}
        </AppText>
        {recap.compliancePct !== null ? <AppText tone="muted">{t("dashboard.lastWeek.compliance", { pct: recap.compliancePct })}</AppText> : null}
        {recap.longestKm > 0 ? <AppText tone="muted">{t("dashboard.lastWeek.longest", { km: formatKm(recap.longestKm) })}</AppText> : null}
        {streak > 1 ? <AppText tone="muted">{tp("dashboard.lastWeek.streak", streak)}</AppText> : null}
      </View>
      {recoveryParts.length > 0 ? (
        <AppText tone="muted">
          {t("dashboard.lastWeek.recoveryTitle")}: {recoveryParts.join(" · ")}
        </AppText>
      ) : null}
      {hint ? <AppText>{t(`dashboard.lastWeek.hint.${hint}`)}</AppText> : null}
      <Button label={t("dashboard.lastWeek.planLink")} variant="secondary" onPress={onOpenPlan} />
    </Card>
  );
}
