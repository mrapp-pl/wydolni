import type { ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { layout, radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";

export interface QuickLogAction {
  key: string;
  label: string;
  icon: ReactNode;
  onPress: () => void;
}

/**
 * Rząd częstych akcji zapisu (zdjęcie · ostatnie · woda · waga · samopoczucie) — każda to przycisk 44 pt z ikoną i słowem.
 * Przewija się w poziomie zamiast zawijać w ścianę; nigdy nie zajmuje głównego przycisku ekranu. Odpowiednik `QuickLogRow` z weba.
 */
export function QuickLogRow({ actions, accessibilityLabel }: { actions: readonly QuickLogAction[]; accessibilityLabel: string }) {
  const { c } = useAppTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={accessibilityLabel} contentContainerStyle={{ gap: space.sm }}>
      {actions.map((a) => (
        <Pressable
          key={a.key}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          onPress={a.onPress}
          style={({ pressed }) => ({
            minHeight: layout.touch,
            flexDirection: "row",
            alignItems: "center",
            gap: space.sm,
            paddingHorizontal: space.lg,
            borderRadius: radius.pill,
            backgroundColor: pressed ? c.line : c.lane,
          })}
        >
          <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            {a.icon}
          </View>
          <AppText variant="label">{a.label}</AppText>
        </Pressable>
      ))}
    </ScrollView>
  );
}
