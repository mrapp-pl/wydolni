import { Pressable, View } from "react-native";
import { layout, radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";

/** Wybór jednej z kilku opcji (radio): pigułki na tle `lane`, wybrana wypełniona `ink` (identyfikacja, „Kontrolki”). */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  hideLabel = false,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  /** Only when the options explain themselves; the screen reader still hears the label. */
  hideLabel?: boolean;
}) {
  const { c } = useAppTheme();
  return (
    <View style={{ gap: space.xs }}>
      {hideLabel ? null : <AppText variant="caption">{label}</AppText>}
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs, backgroundColor: c.lane, borderRadius: radius.sheet + space.sm, padding: space.xs }}>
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
                flexGrow: 1,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: radius.pill,
                backgroundColor: active ? c.ink : "transparent",
              }}
            >
              <AppText variant="label" tone={active ? "ink" : "muted"} style={active ? { color: c.bg } : undefined}>
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
