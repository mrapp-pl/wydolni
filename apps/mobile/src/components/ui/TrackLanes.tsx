import { View } from "react-native";
import { useAppTheme } from "@/theme";

/**
 * Motyw „tory bieżni” na telefonie: kilka współśrodkowych pasów w kształcie stadionu (jak zakręt bieżni).
 * Odpowiednik `TrackLanes` z weba, ale z samych `View` (bez `react-native-svg` — nowa zależność = decyzja właściciela).
 * Czysta dekoracja: ukryta przed czytnikiem ekranu i niedotykalna; kolor to `line`, więc nie niesie znaczenia.
 */
export function TrackLanes({ lanes = 4, height = 160 }: { lanes?: number; height?: number }) {
  const { c } = useAppTheme();
  const n = Math.min(6, Math.max(2, Math.trunc(lanes)));
  const gap = Math.floor((height - 24) / (2 * n));
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", overflow: "hidden" }}
    >
      {Array.from({ length: n }, (_, i) => {
        const h = height - i * gap * 2;
        return (
          <View
            key={i}
            style={{
              position: "absolute",
              width: "140%",
              height: h,
              borderRadius: h / 2,
              borderWidth: 1.5,
              borderColor: c.line,
            }}
          />
        );
      })}
    </View>
  );
}
