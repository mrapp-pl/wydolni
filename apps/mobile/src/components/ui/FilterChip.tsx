import { Pressable } from "react-native";
import { layout, radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";

/**
 * Przełącznik-chip do filtrów („pokaż tylko …”): ≥ 44 px, zaznaczony = wypełniony kolor tekstu (nie akcent, żeby jedyny
 * przycisk akcentowy na ekranie został jedyny). Stan słyszy czytnik ekranu (`selected`), nie tylko widać go po kolorze.
 */
export function FilterChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { c } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        minHeight: layout.touch,
        paddingHorizontal: space.md,
        justifyContent: "center",
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: selected ? c.ink : c.line,
        backgroundColor: selected ? c.ink : c.surface,
      }}
    >
      <AppText variant="label" style={{ color: selected ? c.bg : c.ink }}>
        {label}
      </AppText>
    </Pressable>
  );
}
