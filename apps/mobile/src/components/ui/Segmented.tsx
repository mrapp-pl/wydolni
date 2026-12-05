import { Pressable, View } from "react-native";
import { layout, radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";

/** Wybór jednej z kilku opcji (radio) jako przyciski. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const { c } = useAppTheme();
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="caption">{label}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs, backgroundColor: c.lane, borderRadius: radius.control, padding: space.xs }}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => onChange(o.value)}
              style={{
                minHeight: layout.touch,
                paddingHorizontal: space.md,
                justifyContent: "center",
                borderRadius: radius.control,
                backgroundColor: active ? c.surface : "transparent",
              }}
            >
              <AppText variant="label" tone={active ? "ink" : "muted"}>
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
