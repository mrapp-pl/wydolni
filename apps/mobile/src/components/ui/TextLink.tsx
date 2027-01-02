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
  /** Set when the text opens or closes something below it: then it is a button with that state, not a link. */
  expanded?: boolean;
  /** Spoken name when the visible word alone does not say what it is about. */
  accessibilityLabel?: string;
};

/** Link w treści: cały obszar ma min. 44 px wysokości (layout.touch), nie tylko linijka tekstu. */
export function TextLink({ label, onPress, variant = "body", underline = false, tone = "accent", expanded, accessibilityLabel }: Props) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={expanded === undefined ? "link" : "button"}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
      style={{ minHeight: layout.touch, minWidth: layout.touch, justifyContent: "center", alignSelf: "flex-start" }}
    >
      <AppText variant={variant} tone={tone} style={underline ? { textDecorationLine: "underline" } : undefined}>
        {label}
      </AppText>
    </Pressable>
  );
}
