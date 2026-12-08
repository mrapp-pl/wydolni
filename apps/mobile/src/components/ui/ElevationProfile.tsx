import { View } from "react-native";
import { elevationBars } from "@wydolni/ui-tokens/motifs";
import { useAppTheme } from "@/theme";

const HEIGHT = 48;
const GAP = 1;

/**
 * Znak graficzny „profil wysokości” na telefonie: kolumny z prawdziwych próbek wysokości (m) z zapisu treningu.
 * Ta sama idea co `ElevationProfile` z weba; geometria w `@wydolni/ui-tokens/motifs` (`elevationBars`), rysowana zwykłymi
 * `View` (bez `react-native-svg`). Z `label` jest obrazkiem dla czytnika ekranu; bez niego — czystą dekoracją.
 * Bez dwóch próbek nie rysuje nic (zwraca `null`).
 */
export function ElevationProfile({ samples, label }: { samples: readonly number[]; label?: string }) {
  const { c } = useAppTheme();
  const bars = elevationBars(samples, 48, HEIGHT);
  if (bars.length === 0) return null;
  const a11y = label
    ? ({ accessible: true, accessibilityRole: "image", accessibilityLabel: label } as const)
    : ({ accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const);
  return (
    <View pointerEvents="none" {...a11y} style={{ height: HEIGHT, width: "100%", flexDirection: "row", alignItems: "flex-end", gap: GAP }}>
      {bars.map((h, i) => (
        <View key={i} style={{ flex: 1, height: h, borderTopLeftRadius: 2, borderTopRightRadius: 2, backgroundColor: c.accent, opacity: 0.45 }} />
      ))}
    </View>
  );
}
