import { View } from "react-native";
import { weeklyBarsView } from "@wydolni/core/trends";
import { radius } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";

/** Średnie tygodni jako słupki (układ liczy core: skala min–max, ale płasko przy zmianie < 3% średniej; ostatni tydzień w kolorze akcentu). */
export function WeekBars({ values, label }: { values: (number | null)[]; label: string }) {
  const { c } = useAppTheme();
  const view = weeklyBarsView(values);
  if (view.first === null) return null;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ flexDirection: "row", alignItems: "flex-end", gap: 2, height: 48 }}>
      {view.fractions.map((f, i) => (
        <View
          key={i}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={{
            flex: 1,
            height: f === null ? 2 : 8 + f * 40,
            borderRadius: radius.control / 2,
            backgroundColor: f === null ? c.line : i === values.length - 1 ? c.accent : c.muted,
          }}
        />
      ))}
    </View>
  );
}
