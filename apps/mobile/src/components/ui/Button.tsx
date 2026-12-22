import type { ComponentRef, Ref } from "react";
import { Pressable, type PressableProps } from "react-native";
import { layout, radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";

// Jak na web (`button-styles.ts`): pigułka, primary = pełny akcent (jeden na ekran), secondary = miękkie
// wypełnienie `lane` bez obrysu, ghost = tekst w kolorze tuszu, danger = usuwanie (czerwony tekst, nigdy zieleń marki).
type Variant = "primary" | "secondary" | "ghost" | "danger";

/** Host view of the button, e.g. to move screen-reader focus back to it. */
export type ButtonHost = ComponentRef<typeof Pressable>;

type ButtonProps = Omit<PressableProps, "children"> & { label: string; variant?: Variant; ref?: Ref<ButtonHost> };

export function Button({ label, variant = "primary", disabled, style, ...props }: ButtonProps) {
  const { c } = useAppTheme();
  // Wyłączony przycisk jest neutralny (szary), żeby nie udawał aktywnego w żadnym motywie.
  const textOnly = variant === "ghost" || variant === "danger";
  const background = disabled ? c.lane : variant === "primary" ? c.accent : variant === "secondary" ? c.lane : "transparent";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={(state) => [
        {
          minHeight: layout.touch,
          // A one-glyph button ("‹", "›") was 38 px wide: the touch target is 44 in both directions (#1746).
          minWidth: layout.touch,
          paddingHorizontal: space.lg,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: radius.pill,
          backgroundColor: state.pressed ? (variant === "danger" ? c.badSoft : variant === "secondary" ? c.line : textOnly ? c.lane : background) : background,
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
