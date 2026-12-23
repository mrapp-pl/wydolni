import { useState } from "react";
import { Pressable, View } from "react-native";
import { formatDayLabel } from "@wydolni/core/calendar";
import type { ReadinessHistoryDay, ReadinessVerdict } from "@wydolni/core/readiness";
import { layout, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { useAppTheme } from "@/theme";

const LABEL = {
  normal: "dashboard.readiness.verdict.normal",
  easy: "dashboard.readiness.verdict.easy",
  rest: "dashboard.readiness.verdict.rest",
  none: "goals.trends.readinessHistory.none",
} as const;
const GLYPH = { normal: "●", easy: "◐", rest: "■", none: "–" } as const;

const kindOf = (d: ReadinessHistoryDay): ReadinessVerdict | "none" => (d.view.kind === "ready" ? d.view.verdict : "none");

function reasonsOf(d: ReadinessHistoryDay): string[] {
  if (d.view.kind !== "ready") return [];
  return d.view.reasons.map((r) => t(`dashboard.readiness.reasons.${r.code}`, { value: r.values.value ?? "", baseline: r.values.baseline ?? "" }));
}

/**
 * Ostatnie dwa tygodnie werdyktów gotowości, przeliczone z zapisów (nic nie jest zapisywane). Każdy dzień to przycisk
 * (kształt i opis tekstowy, nie tylko kolor); sygnały wybranego dnia pokazują się niżej. Wskazówka treningowa.
 */
export function ReadinessHistoryStrip({ history }: { history: readonly ReadinessHistoryDay[] }) {
  const { c } = useAppTheme();
  const [selected, setSelected] = useState<string | null>(null);
  if (!history.some((d) => d.view.kind === "ready")) return null;
  const open = history.find((d) => d.day === selected) ?? null;
  const reasons = open ? reasonsOf(open) : [];
  return (
    <Card testID="readiness-history">
      <AppText variant="title">{t("goals.trends.readinessHistory.title")}</AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs }}>
        {history.map((d) => {
          const kind = kindOf(d);
          const text = `${formatDayLabel(d.day)}: ${t(LABEL[kind])}`;
          const on = selected === d.day;
          return (
            <Pressable
              key={d.day}
              accessibilityRole="button"
              accessibilityLabel={text}
              accessibilityState={{ selected: on }}
              onPress={() => setSelected(on ? null : d.day)}
              style={{
                minWidth: layout.touch,
                minHeight: layout.touch,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 8,
                borderWidth: on ? 2 : 1,
                borderStyle: kind === "none" ? "dashed" : "solid",
                borderColor: on ? c.accent : kind === "none" ? c.line : kind === "normal" ? c.ok : c.rest,
                backgroundColor: kind === "normal" ? c.okSoft : kind === "rest" ? c.rest : "transparent",
              }}
            >
              <AppText importantForAccessibility="no" style={{ color: kind === "rest" ? c.surface : c.ink }}>
                {GLYPH[kind]}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <AppText variant="caption" tone="muted">
        {t("goals.trends.readinessHistory.legend")}
      </AppText>
      {open ? (
        <View accessibilityLiveRegion="polite" testID="readiness-history-day">
          <AppText>{`${formatDayLabel(open.day)}: ${t(LABEL[kindOf(open)])}`}</AppText>
          {reasons.length > 0 ? (
            reasons.map((r) => <AppText key={r}>• {r}</AppText>)
          ) : (
            <AppText tone="muted">{kindOf(open) === "none" ? t("goals.trends.readinessHistory.noData") : t("dashboard.readiness.noReasons")}</AppText>
          )}
        </View>
      ) : null}
      <AppText variant="caption" tone="muted">
        {t("goals.trends.readinessHistory.note")}
      </AppText>
    </Card>
  );
}
