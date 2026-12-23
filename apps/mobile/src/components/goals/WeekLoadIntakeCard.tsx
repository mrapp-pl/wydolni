import { useEffect, useState } from "react";
import { View } from "react-native";
import { easyShareDrop } from "@wydolni/core/week-easy-share";
import type { StrengthWeekCount } from "@wydolni/core/strength-weeks";
import { todayLocal } from "@wydolni/core/calendar";
import { weekTableCsv, weekTableCsvName, type WeekLoadRow } from "@wydolni/core/week-load-intake";
import { loadWeeklyEasyShare } from "@wydolni/data/easy-share";
import { borderWidth, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { fmt } from "@/components/nutrition/parts";
import { dayMonth } from "@/components/plan/format";
import { shareCsvText } from "@/components/settings/exportFile";
import { ErrorText } from "@/components/ui/ErrorText";
import { store } from "@/lib/data";
import { useAppTheme } from "@/theme";

const signed = (v: number) =>
  `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmt(Math.abs(v), 1)}`;

/**
 * Last 8 weeks side by side (same core rows as the web table): run, average intake, weight-trend change. Collapsed by
 * default; each week is a stacked block (no columns), so nothing overflows at 360 px or large font. Own data only.
 * With the strength module on, `strength` (same week order as `rows`) adds a "Siłownia: done/planned" line.
 * The easy-running share (#2171) needs the heart-rate recordings, so it loads only after the table is opened; when that
 * fails, the line is not shown. `columns` = lines of the modules that are on.
 */
export function WeekLoadIntakeCard({
  rows,
  exportRows = rows,
  today,
  loadedAt,
  strength = null,
  columns = { running: true, nutrition: true },
}: {
  rows: WeekLoadRow[];
  /** rows for the CSV file (`weekLoadExportRows`); by default the ones on the screen */
  exportRows?: WeekLoadRow[];
  today: string;
  /** when the screen data was read: a refresh or a new run counts the easy share again */
  loadedAt: number | null;
  strength?: readonly (StrengthWeekCount | null)[] | null;
  columns?: { running: boolean; nutrition: boolean };
}) {
  const { c } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [shareFailed, setShareFailed] = useState(false);
  const [easy, setEasy] = useState<readonly (number | null)[] | null>(null);
  const { running, nutrition } = columns;
  useEffect(() => {
    if (!open || !running) return;
    let alive = true;
    loadWeeklyEasyShare(store, today).then(
      (shares) => alive && setEasy(shares),
      () => alive && setEasy(null),
    );
    return () => {
      alive = false;
    };
  }, [open, running, today, loadedAt]);
  const shares = running ? easy : null;
  const drop = shares ? easyShareDrop(shares) : null;
  if (rows.length < 2) return null;
  async function share() {
    const result = await shareCsvText(weekTableCsvName(todayLocal()), weekTableCsv(exportRows, strength, columns));
    setShareFailed(result.kind !== "shared");
  }
  const dash = t("goals.trends.weekLoad.none");
  return (
    <Card testID="week-load-table">
      <AppText variant="title">{t(nutrition ? "goals.trends.weekLoad.title" : "goals.trends.weekLoad.titlePlain")}</AppText>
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
            const partial = nutrition ? r.partial : r.current;
            const share = shares?.[i];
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
                  accessibilityLabel={`${weekLabel}${partial ? ` ${t("goals.trends.weekLoad.partialSr")}` : ""}`}
                >
                  {`${weekLabel}${partial ? ` ${t("goals.trends.weekLoad.partialMark")}` : ""}`}
                </AppText>
                {running ? <AppText>{`${t("goals.trends.weekLoad.colRun")}: ${fmt(r.runKm, 1)} km · ${r.runMinutes} min`}</AppText> : null}
                {shares ? <AppText>{`${t("goals.trends.weekLoad.colEasy")}: ${typeof share === "number" ? `${share}%` : dash}`}</AppText> : null}
                {nutrition ? <AppText>{`${t("goals.trends.weekLoad.colKcal")}: ${r.avgKcal !== null ? fmt(r.avgKcal, 0) : dash}`}</AppText> : null}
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
            {t(nutrition ? "goals.trends.weekLoad.legend" : "goals.trends.weekLoad.legendPlain")}
          </AppText>
          {shares ? (
            <AppText variant="caption" tone="muted">
              {t("goals.trends.weekLoad.easyLegend")}
            </AppText>
          ) : null}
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
