import { Pressable, View } from "react-native";
import { layout, radius, space } from "@wydolni/ui-tokens";
import { stepPortion } from "@wydolni/core/progress";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";

/**
 * Porcja w gramach: duża wartość między przyciskami − / + (krok 10 g, cel dotyku 44 pt). Odpowiednik `PortionSlider` z weba
 * bez suwaka (suwak to nowa zależność natywna); skok o krok liczy `stepPortion` z core, tu nie ma żadnej arytmetyki.
 * Wartość jest sterowana z zewnątrz; etykiety przychodzą z plików tłumaczeń.
 */
export function PortionStepper({
  label,
  value,
  onChange,
  decreaseLabel,
  increaseLabel,
  min = 0,
  max = 1000,
  step = 10,
  unit = "g",
  formatValue,
}: {
  label: string;
  value: number;
  onChange: (grams: number) => void;
  decreaseLabel: string;
  increaseLabel: string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  /** Own display text for the value (e.g. metres shown as km); defaults to "value unit". */
  formatValue?: (value: number) => string;
}) {
  const { c } = useAppTheme();
  const clamped = Math.min(max, Math.max(min, value));
  const nudge = (dir: 1 | -1) => onChange(stepPortion(clamped, dir, { step, min, max }));
  const button = (text: string, a11y: string, disabled: boolean, dir: 1 | -1) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => nudge(dir)}
      style={({ pressed }) => ({
        width: layout.touch,
        minHeight: layout.touch,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: radius.pill,
        backgroundColor: pressed ? c.line : c.lane,
        opacity: disabled ? 0.4 : 1,
      })}
    >
      <AppText variant="numberLarge">{text}</AppText>
    </Pressable>
  );
  return (
    <View accessible={false} style={{ gap: space.xs }}>
      <AppText variant="label">{label}</AppText>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md }}>
        {button("−", decreaseLabel, clamped <= min, -1)}
        <View
          style={{ flexShrink: 1, alignItems: "center" }}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{ min, max, now: clamped, text: formatValue ? formatValue(clamped) : `${clamped} ${unit}` }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === "increment" ? 1 : -1)}
        >
          <AppText variant="numberLarge" numberOfLines={1} adjustsFontSizeToFit>
            {formatValue ? formatValue(clamped) : `${clamped} ${unit}`}
          </AppText>
        </View>
        {button("+", increaseLabel, clamped >= max, 1)}
      </View>
    </View>
  );
}
