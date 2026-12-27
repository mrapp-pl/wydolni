// "Tonaż tygodniowo" on the phone strength screen (#2225): same core output and texts as the panel.
import { View } from "react-native";
import { formatDecimal } from "@wydolni/core/calculators";
import { strengthVolumeWeeks, type StrengthVolumeWeek } from "@wydolni/core/strength-volume";
import { radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { useLocalData } from "@/components/plan/data";
import { dayLabel, dayMonth } from "@/components/plan/format";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { useAppTheme } from "@/theme";
import { strengthRepo } from "./data";

const STRIP_WEEKS = 6;

async function load(today: string): Promise<StrengthVolumeWeek[]> {
  const programs = await strengthRepo.listPrograms();
  const loaded = await Promise.all(programs.map((p) => strengthRepo.load(p.id)));
  return strengthVolumeWeeks(loaded.flatMap((l) => l?.sessions ?? []), today, STRIP_WEEKS).weeks;
}

export function StrengthTonnageStrip({ version }: { version: number | null }) {
  const { c } = useAppTheme();
  const { data } = useLocalData(load, String(version));
  if (data === null || data.every((w) => w.sets === null)) return null;
  const last = data.length - 1;
  return (
    <Card>
      <View style={{ gap: space.sm }}>
        <AppText variant="title">{t("strength.tonnage.title")}</AppText>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {data.map((w, i) => {
            const value = w.sets === null ? null : formatDecimal((w.tonnageKg ?? 0) / 1000, 1);
            const date = dayLabel(w.weekStart);
            const label = value === null ? t("strength.tonnage.weekNone", { date }) : t(i === last ? "strength.tonnage.weekTipCurrent" : "strength.tonnage.weekTip", { date, value });
            return (
              <View
                key={w.weekStart}
                accessible
                accessibilityLabel={label}
                style={{ minWidth: "30%", flexGrow: 1, minHeight: 44, paddingHorizontal: space.sm, paddingVertical: space.xs, borderWidth: 1, borderColor: c.line, borderRadius: radius.card }}
              >
                <AppText variant="title">{value === null ? "—" : t("strength.tonnage.unit", { value })}</AppText>
                <AppText variant="caption" tone="muted">{dayMonth(w.weekStart)}{i === last ? ` · ${t("strength.tonnage.inProgress")}` : ""}</AppText>
              </View>
            );
          })}
        </View>
        <AppText variant="caption" tone="muted">{t("strength.tonnage.note")}</AppText>
      </View>
    </Card>
  );
}
