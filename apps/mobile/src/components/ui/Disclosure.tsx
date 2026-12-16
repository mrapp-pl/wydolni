import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { layout, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";
import { Icon } from "./Icon";

/**
 * Rzadziej używana część ekranu pod jednym przyciskiem (domyślnie zwinięta): wiersz 44 pt z chevronem i słowem,
 * czytnik ekranu słyszy „przycisk, zwinięte/rozwinięte”. Treść jest montowana dopiero po rozwinięciu, więc zwinięta
 * sekcja nie wczytuje danych. Odpowiednik `<details>` z weba.
 */
export function Disclosure({
  label,
  hint,
  children,
  initiallyOpen = false,
  testID,
}: {
  label: string;
  /** Krótka linia pod etykietą: co jest w środku (np. „Produkty, eksport, dane do wyliczeń”). */
  hint?: string;
  children: ReactNode;
  initiallyOpen?: boolean;
  testID?: string;
}) {
  const { c } = useAppTheme();
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View style={{ gap: space.md }}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={hint ? `${label}. ${hint}` : label}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={({ pressed }) => ({
          minHeight: layout.touch,
          flexDirection: "row",
          alignItems: "center",
          gap: space.sm,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <View style={open ? { transform: [{ rotate: "90deg" }] } : undefined}>
          <Icon name="chevronRight" size={16} color={c.muted} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="label">{label}</AppText>
          {hint ? (
            <AppText variant="caption" tone="muted">
              {hint}
            </AppText>
          ) : null}
        </View>
      </Pressable>
      {open ? <View style={{ gap: space.lg }}>{children}</View> : null}
    </View>
  );
}
