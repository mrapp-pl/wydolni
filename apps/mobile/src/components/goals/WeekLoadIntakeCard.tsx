import { useState } from "react";
import { View } from "react-native";
import { easyShareDrop } from "@wydolni/core/week-easy-share";
import type { WeekLoadRow } from "@wydolni/core/week-load-intake";
import { borderWidth, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { fmt } from "@/components/nutrition/parts";
import { dayMonth } from "@/components/plan/format";
import { useAppTheme } from "@/theme";

const signed = (v: number) =>
  `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmt(Math.abs(v), 1)}`;

/**
 * Last 8 weeks side by side (same core rows as the web table): run, average intake, weight-trend change. Collapsed by
 * default; each week is a stacked block (no columns), so nothing overflows at 360 px or large font. Own data only.
 */
export function WeekLoadIntakeCard({ rows, easyPcts = null }: { rows: WeekLoadRow[]; easyPcts?: readonly (number | null)[] | null }) {
  const { c } = useAppTheme();
  const [open, setOpen] = useState(false);
  if (rows.length < 2) return null;
  // Wiersz „Spokojnie” tylko wtedy, gdy któryś tydzień ma biegi z tętnem (#2171); te same liczby co w panelu.
  const easy = easyPcts && easyPcts.length === rows.length && easyPcts.some((p) => p !== null) ? easyPcts : null;
  const drop = easy ? easyShareDrop(easy, rows[rows.length - 1]?.current ?? true) : null;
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
          {drop ? <AppText>{t("goals.trends.weekLoad.easyDrop", { from: drop.fromPct, to: drop.toPct })}</AppText> : null}
          {rows.map((r, i) => {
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
                {easy ? <AppText>{`${t("goals.trends.weekLoad.colEasy")}: ${easy[i] !== null && easy[i] !== undefined ? `${easy[i]}%` : dash}`}</AppText> : null}
              </View>
            );
          })}
          <AppText variant="caption" tone="muted">
            {t("goals.trends.weekLoad.legend")}
          </AppText>
          {easy ? (
            <AppText variant="caption" tone="muted">
              {t("goals.trends.weekLoad.easyLegend")}
            </AppText>
          ) : null}
          <AppText variant="caption" tone="muted">
            {t("goals.trends.weekLoad.note")}
          </AppText>
        </View>
      ) : null}
    </Card>
  );
}
