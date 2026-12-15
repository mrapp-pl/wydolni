import { View } from "react-native";
import { readinessHistory, wellnessFromTrendDays } from "@wydolni/core/readiness";
import type { TrendDay } from "@wydolni/core/trends";
import { radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { dayMonth } from "@/components/plan/format";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { useAppTheme } from "@/theme";

/** 14 days of recomputed readiness (#2174): one marker per day with its own label; hidden without any verdict. */
export function ReadinessHistoryStrip({ days, runs, today }: { days: readonly TrendDay[]; runs: readonly { date: string; durationS: number }[]; today: string }) {
  const { c } = useAppTheme();
  const history = readinessHistory(wellnessFromTrendDays(days), runs, today);
  if (history.every((h) => h.verdict === null)) return null;
  const tone = { normal: c.accent, easy: c.warn, rest: c.rest } as const;
  const label = (h: (typeof history)[number]) =>
    t("goals.trends.readinessHistory.day", { day: dayMonth(h.day), verdict: h.verdict ? t(`dashboard.readiness.verdict.${h.verdict}`) : t("goals.trends.readinessHistory.none") });
  return (
    <Card testID="readiness-history">
      <AppText variant="title">{t("goals.trends.readinessHistory.title")}</AppText>
      <View accessibilityRole="list" accessibilityLabel={t("goals.trends.readinessHistory.listLabel")} style={{ flexDirection: "row", gap: 3 }}>
        {history.map((h) => (
          <View key={h.day} accessible accessibilityLabel={label(h)} style={{ flex: 1, height: 24, borderRadius: radius.control / 2, backgroundColor: h.verdict ? tone[h.verdict] : c.line }} />
        ))}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <AppText variant="caption" tone="muted">{dayMonth(history[0]!.day)}</AppText>
        <AppText variant="caption" tone="muted">{dayMonth(history[history.length - 1]!.day)}</AppText>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
        {(["normal", "easy", "rest"] as const).map((v) => (
          <View key={v} style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
            <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: tone[v] }} />
            <AppText variant="caption">{t(`dashboard.readiness.verdict.${v}`)}</AppText>
          </View>
        ))}
      </View>
      <AppText variant="caption" tone="muted">
        {t("goals.trends.readinessHistory.note")}
      </AppText>
    </Card>
  );
}
