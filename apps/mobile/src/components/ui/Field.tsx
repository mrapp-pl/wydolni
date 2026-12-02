import { useState } from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import { borderWidth, fontSize, layout, nativeFontFamily, radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";

type FieldProps = TextInputProps & {
  label: string;
  hint?: string;
  error?: string;
  /** Liczby (tempo, czas, dystans) — cyfry tabelaryczne Figtree. */
  numeric?: boolean;
};

/** Pole tekstowe z etykietą nad polem, podpowiedzią i błędem. */
export function Field({ label, hint, error, numeric, style, onFocus, onBlur, ...props }: FieldProps) {
  const { c } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const message = error ?? hint;
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="caption">{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={message}
        placeholderTextColor={c.muted}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          {
            minHeight: layout.touch,
            paddingHorizontal: space.md,
            borderRadius: radius.control,
            borderWidth: focused ? borderWidth.focus : borderWidth.hairline,
            borderColor: error ? c.bad : focused ? c.accent : c.lineStrong,
            backgroundColor: c.surface,
            color: c.ink,
            fontSize: fontSize.md,
            fontFamily: numeric ? nativeFontFamily.numeric.medium : nativeFontFamily.body.regular,
            fontVariant: numeric ? ["tabular-nums"] : undefined,
          },
          style,
        ]}
        {...props}
      />
      {/* Region live jest zawsze zamontowany, żeby czytnik ogłosił błąd, gdy tekst się pojawi. */}
      <View accessibilityLiveRegion="polite">
        {message ? (
          <AppText variant="caption" tone={error ? "bad" : "muted"}>
            {message}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}
