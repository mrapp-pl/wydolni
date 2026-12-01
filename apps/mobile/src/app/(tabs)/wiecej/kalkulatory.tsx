import { Link } from "expo-router";
import { Pressable, View } from "react-native";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { MOBILE_CALCULATORS, type MobileCalcGroup } from "@/components/calc/registry";
import { AppText } from "@/components/ui/AppText";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";
import { useAppTheme } from "@/theme";

const GROUPS: { group: MobileCalcGroup; title: string }[] = [
  { group: "training", title: t("calc.index.groupTraining") },
  { group: "nutrition", title: t("calc.index.groupNutrition") },
];

/** Lista kalkulatorów w dwóch grupach; każdy otwiera się jako osobny ekran (wiecej/kalkulator/[id]). */
export default function CalculatorsScreen() {
  const { c } = useAppTheme();
  return (
    <Screen>
      <AppText tone="muted">{t("calc.index.panelLead")}</AppText>
      {GROUPS.map(({ group, title }) => (
        <View key={group} style={{ gap: space.sm }}>
          <AppText variant="label" accessibilityRole="header">
            {title}
          </AppText>
          <View
            style={{
              backgroundColor: c.surface,
              borderColor: c.line,
              borderWidth: borderWidth.hairline,
              borderRadius: radius.card,
              overflow: "hidden",
            }}
          >
            {MOBILE_CALCULATORS.filter((calc) => calc.group === group).map(({ id }, index) => (
              <Link key={id} href={{ pathname: "/wiecej/kalkulator/[id]", params: { id } }} asChild>
                <Pressable
                  accessibilityRole="link"
                  style={({ pressed }) => ({
                    minHeight: layout.touch + space.xl,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: space.md,
                    paddingHorizontal: space.lg,
                    paddingVertical: space.md,
                    backgroundColor: pressed ? c.zebra : "transparent",
                    borderTopWidth: index === 0 ? 0 : borderWidth.hairline,
                    borderTopColor: c.line,
                  })}
                >
                  <View style={{ flex: 1, gap: space.xs }}>
                    <AppText variant="label">{t(`calc.calculators.${id}.name`)}</AppText>
                    <AppText variant="caption" tone="muted" numberOfLines={2}>
                      {t(`calc.calculators.${id}.description`)}
                    </AppText>
                  </View>
                  <Icon name="chevronRight" size={18} color={c.muted} />
                </Pressable>
              </Link>
            ))}
          </View>
        </View>
      ))}
    </Screen>
  );
}
