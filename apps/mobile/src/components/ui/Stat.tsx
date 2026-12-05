import { View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { AppText } from "./AppText";
import { BigNumber } from "./BigNumber";

/** Kafelek liczby: etykieta (caption, muted), duża liczba z jednostką, opcjonalna linia kontekstu. Nie jest linkiem. `grid` = dwie kolumny w zawijanym rzędzie (`Row`). */
export function Stat({ label, value, unit, hint, size = "tile", grid }: { label: string; value: string; unit?: string; hint?: string; size?: "card" | "tile"; grid?: boolean }) {
  return (
    <View style={[{ gap: space.xs }, grid ? { minWidth: "45%" } : null]}>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      <BigNumber value={value} unit={unit} size={size} />
      {hint ? (
        <AppText variant="caption" tone="muted">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}
