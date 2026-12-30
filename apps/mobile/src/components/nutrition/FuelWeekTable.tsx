// "Fuel for training" on the phone week card: one tappable row per hard day (carbs and protein logged vs target).
// Numbers and the hint come from @wydolni/core (fuelCheck / fuelHintKey); this file only lays them out. Calm wording, no shaming.

import { Pressable, View } from "react-native";
import { type FuelRow, fuelHintKey } from "@wydolni/core/fuel-check";
import { layout, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Icon } from "@/components/ui/Icon";
import { useAppTheme } from "@/theme";
import { dayLabel, fmt } from "./parts";

const amount = (n: { loggedG: number | null; targetG: number }) =>
  n.loggedG === null || n.loggedG <= 0 ? t("nutrition.weekSummary.fuel.none") : t("nutrition.weekSummary.fuel.amount", { logged: fmt(n.loggedG, 0), target: fmt(n.targetG, 0) });

interface Props {
  rows: readonly FuelRow[];
  /** opens that day's meal log */
  onPickDay: (day: string) => void;
}

export function FuelWeekTable({ rows, onPickDay }: Props) {
  const { c } = useAppTheme();
  if (rows.length === 0) return null;
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="label" accessibilityRole="header">
        {t("nutrition.weekSummary.fuel.title")}
      </AppText>
      {rows.map((r) => {
        const kind = t(`nutrition.dayKind.${r.kind}`).toLowerCase();
        const kindText = r.strength ? t("nutrition.weekSummary.fuel.withStrength", { kind }) : kind;
        const label = t("nutrition.weekSummary.fuel.line", { day: dayLabel(r.day), kind: kindText, carbs: amount(r.carbs), protein: amount(r.protein) });
        return (
          <Pressable
            key={r.day}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityHint={t("nutrition.weekSummary.fuel.openDay")}
            onPress={() => onPickDay(r.day)}
            style={({ pressed }) => ({ minHeight: layout.touch, flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: space.xs, borderBottomWidth: 1, borderBottomColor: c.line, opacity: pressed ? 0.7 : 1 })}
          >
            <View style={{ flex: 1 }}>
              <AppText variant="label">{`${dayLabel(r.day)} · ${kindText}`}</AppText>
              <AppText>{`${t("nutrition.weekSummary.fuel.carbsShort")} ${amount(r.carbs)}`}</AppText>
              <AppText>{`${t("nutrition.weekSummary.fuel.proteinShort")} ${amount(r.protein)}`}</AppText>
            </View>
            <Icon name="chevronRight" size={18} color={c.muted} />
          </Pressable>
        );
      })}
      <AppText variant="caption" tone="muted">
        {t(`nutrition.weekSummary.fuel.${fuelHintKey(rows)}`)}
      </AppText>
    </View>
  );
}
