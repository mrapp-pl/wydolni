import { Pressable, View } from "react-native";
import { layout, space } from "@wydolni/ui-tokens";
import { AppText } from "./AppText";
import { BigNumber } from "./BigNumber";

type StatProps = {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  size?: "card" | "tile";
  grid?: boolean;
  /** Opens the thing behind the number (e.g. the run). The whole tile becomes a link (min. 44 px) and the hint is styled as one. */
  onPress?: () => void;
};

/** Kafelek liczby: etykieta (caption, muted), duża liczba z jednostką, opcjonalna linia kontekstu. Z `onPress` cały kafelek jest linkiem. `grid` = dwie kolumny w zawijanym rzędzie (`Row`). */
export function Stat({ label, value, unit, hint, size = "tile", grid, onPress }: StatProps) {
  const body = (
    <>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      <BigNumber value={value} unit={unit} size={size} />
      {hint ? (
        <AppText variant="caption" tone={onPress ? "accent" : "muted"} style={onPress ? { textDecorationLine: "underline" } : undefined}>
          {hint}
        </AppText>
      ) : null}
    </>
  );
  const style = [{ gap: space.xs }, grid ? { minWidth: "45%" as const } : null];
  if (!onPress) return <View style={style}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={[label, unit ? `${value} ${unit}` : value, hint].filter(Boolean).join(", ")}
      onPress={onPress}
      style={[...style, { minHeight: layout.touch }]}
    >
      {body}
    </Pressable>
  );
}
