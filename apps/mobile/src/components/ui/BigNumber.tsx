import { View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { AppText } from "./AppText";

/**
 * Jedyny sposób pokazania dużej liczby w aplikacji: cyfry tabelaryczne, jednostka w `muted` tuż obok.
 * Odpowiednik `BigNumber` z weba (decyzja 14: liczba nigdy bez jednostki lub etykiety).
 * `card` = 32 px (karty, przykłady), `tile` = 24 px (gęste kafelki).
 */
export function BigNumber({ value, unit, size = "card", selectable }: { value: string; unit?: string; size?: "card" | "tile"; selectable?: boolean }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", gap: space.xs }}>
      <AppText variant="numberLarge" selectable={selectable} style={size === "tile" ? { fontSize: 24, lineHeight: 30 } : undefined}>
        {value}
      </AppText>
      {unit ? (
        <AppText variant="caption" tone="muted">
          {unit}
        </AppText>
      ) : null}
    </View>
  );
}
