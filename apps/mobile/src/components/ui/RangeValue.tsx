import { View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { rangeParts } from "@wydolni/core/progress";
import { AppText } from "./AppText";
import { BigNumber } from "./BigNumber";

/**
 * Szacowana liczba: „≈ 420–560 kcal” + źródło i pewność pod spodem (decyzja 71: oszacowanie pokazuje zakres lub „≈”
 * i źródło; goła liczba tylko dla wartości wpisanych lub zmierzonych). Odpowiednik `RangeValue` z weba.
 */
export function RangeValue({
  low,
  high,
  unit,
  source,
  confidence,
  size = "card",
  approx = "≈",
}: {
  low: number;
  high: number;
  unit: string;
  source: string;
  confidence?: string;
  size?: "card" | "tile";
  approx?: string;
}) {
  const parts = rangeParts(low, high);
  const value = parts.single ? parts.text[0] : `${parts.text[0]}–${parts.text[1]}`;
  return (
    <View style={{ gap: space.xs }}>
      <BigNumber value={`${approx} ${value}`} unit={unit} size={size} />
      <AppText variant="caption" tone="muted">
        {source}
        {confidence ? ` · ${confidence}` : ""}
      </AppText>
    </View>
  );
}
