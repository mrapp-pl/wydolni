import { Pressable, type PressableProps } from "react-native";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";

// Styl Stravy (jak na web): primary = pełny akcent (jeden na ekran), secondary = obrys tuszem,
// ghost = tekst w kolorze tuszu, danger = usuwanie (czerwony tekst, nigdy zieleń marki).
type Variant = "primary" | "secondary" | "ghost" | "danger";

type ButtonProps = Omit<PressableProps, "children"> & { label: string; variant?: Variant };

export function Button({ label, variant = "primary", disabled, style, ...props }: ButtonProps) {
  const { c } = useAppTheme();
  // Wyłączony przycisk jest neutralny (szary), żeby nie udawał aktywnego w żadnym motywie.
  const textOnly = variant === "ghost" || variant === "danger";
  const background = disabled ? c.lane : variant === "primary" ? c.accent : variant === "secondary" ? c.surface : "transparent";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={(state) => [
        {
          minHeight: layout.touch,
          paddingHorizontal: space.lg,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: radius.control,
          backgroundColor: state.pressed && textOnly ? (variant === "danger" ? c.badSoft : c.lane) : background,
          borderWidth: variant === "secondary" && !disabled ? borderWidth.hairline : 0,
          borderColor: c.ink,
          opacity: state.pressed && !textOnly ? 0.85 : 1,
        },
        typeof style === "function" ? style(state) : style,
      ]}
      {...props}
    >
      <AppText variant="label" tone={disabled ? "muted" : variant === "primary" ? "onAccent" : variant === "danger" ? "bad" : "ink"}>
        {label}
      </AppText>
    </Pressable>
  );
}
