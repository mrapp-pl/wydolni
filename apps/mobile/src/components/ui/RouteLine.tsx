import { useState } from "react";
import { View } from "react-native";
import { routePoints, routeSegments } from "@wydolni/ui-tokens/motifs";
import { useAppTheme } from "@/theme";

const HEIGHT = 16;
const STROKE = 1.5;

/**
 * Znak graficzny „linia trasy” (profil wysokości) na telefonie: ta sama geometria co `RouteLine` z weba
 * (`@wydolni/ui-tokens/motifs`), narysowana cienkimi, obróconymi `View` — bez `react-native-svg`.
 * Czysta dekoracja (ukryta przed czytnikiem ekranu); `seed` wybiera jeden z kilku stałych profili.
 */
export function RouteLine({ seed = 0 }: { seed?: number }) {
  const { c } = useAppTheme();
  const [width, setWidth] = useState(0);
  const segments = width > 0 ? routeSegments(routePoints(seed, width, HEIGHT)) : [];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
      style={{ height: HEIGHT, width: "100%" }}
    >
      {segments.map((s, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            left: s.cx - s.length / 2,
            top: s.cy - STROKE / 2,
            width: s.length,
            height: STROKE,
            borderRadius: STROKE,
            backgroundColor: c.lineStrong,
            transform: [{ rotate: `${s.angleDeg}deg` }],
          }}
        />
      ))}
    </View>
  );
}
