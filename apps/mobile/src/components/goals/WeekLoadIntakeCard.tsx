import { useState } from "react";
import { View } from "react-native";
import type { StrengthWeekCount } from "@wydolni/core/strength-weeks";
import { todayLocal } from "@wydolni/core/calendar";
import { weekTableCsv, weekTableCsvName, type WeekLoadRow } from "@wydolni/core/week-load-intake";
import { borderWidth, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { fmt } from "@/components/nutrition/parts";
import { dayMonth } from "@/components/plan/format";
import { shareCsvText } from "@/components/settings/exportFile";
import { ErrorText } from "@/components/ui/ErrorText";
import { useAppTheme } from "@/theme";

const signed = (v: number) =>
  `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmt(Math.abs(v), 1)}`;

/**
 * Last 8 weeks side by side (same core rows as the web table): run, average intake, weight-trend change. Collapsed by
 * default; each week is a stacked block (no columns), so nothing overflows at 360 px or large font. Own data only.
 * With the strength module on, `strength` (same week order as `rows`) adds a "Siłownia: done/planned" line.
 */
type Props = { rows: WeekLoadRow[]; exportRows?: WeekLoadRow[]; strength?: readonly (StrengthWeekCount | null)[] | null };

export function WeekLoadIntakeCard({ rows, exportRows = rows, strength = null }: Props) {
  const { c } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [shareFailed, setShareFailed] = useState(false);
  if (rows.length < 2) return null;
  async function share() {
    const result = await shareCsvText(weekTableCsvName(todayLocal()), weekTableCsv(exportRows, strength));
    setShareFailed(result.kind !== "shared");
  }
  const dash = t("goals.trends.weekLoad.none");
  return (
    <Card testID="week-load-table">
      <AppText variant="title">{t("goals.trends.weekLoad.title")}</AppText>
      <Button
        label={
          open
            ? t("goals.trends.weekLoad.hide")
            : t("goals.trends.weekLoad.show")
        }
        variant="secondary"
        onPress={() => setOpen(!open)}
        accessibilityState={{ expanded: open }}
      />
      {open ? (
        <View style={{ gap: space.sm }}>
          <AppText variant="caption" tone="muted">
            {t("goals.trends.weekLoad.caption")}
          </AppText>
          {rows.map((r, i) => {
            const lift = strength ? (strength[i] ?? null) : undefined;
            const weekLabel = `${t("goals.trends.weekLoad.colWeek")} ${dayMonth(r.weekStart)}`;
            return (
              <View
                key={r.weekStart}
                style={{
                  gap: space.xs,
                  paddingTop: space.sm,
                  borderTopWidth: borderWidth.hairline,
                  borderTopColor: c.line,
                }}
              >
                <AppText
                  variant="label"
                  accessibilityLabel={`${weekLabel}${r.partial ? ` ${t("goals.trends.weekLoad.partialSr")}` : ""}`}
                >
                  {`${weekLabel}${r.partial ? ` ${t("goals.trends.weekLoad.partialMark")}` : ""}`}
                </AppText>
                <AppText>{`${t("goals.trends.weekLoad.colRun")}: ${fmt(r.runKm, 1)} km · ${r.runMinutes} min`}</AppText>
                <AppText>{`${t("goals.trends.weekLoad.colKcal")}: ${r.avgKcal !== null ? fmt(r.avgKcal, 0) : dash}`}</AppText>
                <AppText>{`${t("goals.trends.weekLoad.colWeight")}: ${r.weightTrendDeltaKg !== null ? signed(r.weightTrendDeltaKg) : dash}`}</AppText>
                {lift !== undefined ? (
                  <AppText
                    accessibilityLabel={lift ? t("goals.trends.weekLoad.strengthSr", { done: lift.done, planned: lift.planned }) : undefined}
                  >{`${t("goals.trends.weekLoad.colStrength")}: ${lift ? `${lift.done}/${lift.planned}` : dash}`}</AppText>
                ) : null}
              </View>
            );
          })}
          <AppText variant="caption" tone="muted">
            {t("goals.trends.weekLoad.legend")}
          </AppText>
          {strength ? (
            <AppText variant="caption" tone="muted">
              {t("goals.trends.weekLoad.strengthLegend")}
            </AppText>
          ) : null}
          <AppText variant="caption" tone="muted">
            {t("goals.trends.weekLoad.note")}
          </AppText>
          {exportRows.length > 0 ? (
            <Button label={t("goals.trends.weekLoad.share")} variant="secondary" onPress={() => void share()} />
          ) : (
            <AppText variant="caption" tone="muted">
              {t("goals.trends.weekLoad.noFile")}
            </AppText>
          )}
          {shareFailed ? <ErrorText>{t("goals.trends.weekLoad.shareError")}</ErrorText> : null}
        </View>
      ) : null}
    </Card>
  );
}
