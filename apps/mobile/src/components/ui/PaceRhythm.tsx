import { View } from "react-native";
import { paceRhythmBars } from "@wydolni/ui-tokens/motifs";
import { useAppTheme } from "@/theme";

const HEIGHT = 32;
const GAP = 3;

/**
 * Znak graficzny „rytm tempa” na telefonie: jeden słupek na odcinek (km), wyższy = szybszy.
 * Ta sama geometria co `PaceRhythm` z weba (`paceRhythmBars` z `@wydolni/ui-tokens/motifs`), narysowana zwykłymi `View`
 * (bez `react-native-svg`). Z `label` jest obrazkiem dla czytnika ekranu; bez niego — czystą dekoracją.
 */
export function PaceRhythm({ paces, label }: { paces: readonly number[]; label?: string }) {
  const { c } = useAppTheme();
  const bars = paceRhythmBars(paces, HEIGHT);
  const tallest = Math.max(...bars);
  const a11y = label
    ? ({ accessible: true, accessibilityRole: "image", accessibilityLabel: label } as const)
    : ({ accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const);
  return (
    <View
      pointerEvents="none"
      {...a11y}
      style={{ height: HEIGHT, width: "100%", flexDirection: "row", alignItems: "flex-end", gap: GAP }}
    >
      {bars.map((h, i) => (
        <View
          key={i}
          style={{ flex: 1, maxWidth: 14, height: h, borderRadius: 2, backgroundColor: c.accent, opacity: h === tallest ? 1 : 0.55 }}
        />
      ))}
    </View>
  );
}
