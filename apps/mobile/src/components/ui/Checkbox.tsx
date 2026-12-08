import { Pressable, View } from "react-native";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";
import { Icon } from "./Icon";

type CheckboxProps = {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Podpis obok pola; cały wiersz jest celem dotyku. Bez podpisu podaj `accessibilityLabel`. */
  label?: string;
  accessibilityLabel?: string;
  disabled?: boolean;
};

/** Wspólne pole wyboru: rola checkbox, cel dotyku ≥ 44 px, obrys `lineStrong` (kontrast 3:1). */
export function Checkbox({ checked, onChange, label, accessibilityLabel, disabled }: CheckboxProps) {
  const { c } = useAppTheme();
  const box = (
    <View
      style={{
        width: label ? 22 : layout.touch,
        height: label ? 22 : undefined,
        minHeight: label ? undefined : layout.touch,
        borderRadius: label ? radius.control / 2 : radius.control,
        borderWidth: label ? 2 : borderWidth.hairline,
        borderColor: checked ? c.ink : c.lineStrong,
        backgroundColor: checked ? c.ink : label ? "transparent" : c.surface,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {checked ? <Icon name="check" size={label ? 14 : 20} color={c.bg} /> : null}
    </View>
  );
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled: !!disabled }}
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      style={{ minHeight: layout.touch, minWidth: layout.touch, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm }}
    >
      {box}
      {label ? <AppText style={{ flex: 1 }}>{label}</AppText> : null}
    </Pressable>
  );
}
