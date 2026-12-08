import { Pressable } from "react-native";
import { layout, space } from "@wydolni/ui-tokens";
import { AppSwitch } from "./AppSwitch";
import { AppText } from "./AppText";

type SwitchRowProps = {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
};

/**
 * Switch with its label: the whole row is the touch target (>= 44 pt, grows with large text) and one screen-reader
 * element ("label, on/off"). The inner `Switch` only draws the state; the row owns the press (like `Checkbox`).
 */
export function SwitchRow({ label, value, onChange, disabled }: SwitchRowProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: !!disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={{ minHeight: layout.touch, flexDirection: "row", alignItems: "center", gap: space.sm }}
    >
      <AppSwitch
        value={value}
        disabled={disabled}
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      />
      <AppText style={{ flexShrink: 1 }}>{label}</AppText>
    </Pressable>
  );
}
