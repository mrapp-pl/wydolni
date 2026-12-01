import { Pressable } from "react-native";
import { layout } from "@wydolni/ui-tokens";
import { AppText } from "./AppText";

type Props = {
  label: string;
  onPress: () => void;
  /** Typografia tekstu linku (domyślnie jak w treści). */
  variant?: "body" | "caption" | "label";
  underline?: boolean;
  tone?: "accent" | "muted";
};

/** Link w treści: cały obszar ma min. 44 px wysokości (layout.touch), nie tylko linijka tekstu. */
export function TextLink({ label, onPress, variant = "body", underline = false, tone = "accent" }: Props) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={{ minHeight: layout.touch, minWidth: layout.touch, justifyContent: "center", alignSelf: "flex-start" }}
    >
      <AppText variant={variant} tone={tone} style={underline ? { textDecorationLine: "underline" } : undefined}>
        {label}
      </AppText>
    </Pressable>
  );
}
