import { useState, type ComponentRef, type Ref } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { t } from "@wydolni/ui-tokens/i18n";
import { borderWidth, fontSize, layout, nativeFontFamily, radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";

type FieldProps = TextInputProps & {
  label: string;
  hint?: string;
  error?: string;
  /** Liczby (tempo, czas, dystans) — cyfry tabelaryczne Figtree. */
  numeric?: boolean;
  /** Pole hasła z przyciskiem pokaż/ukryj (domyślnie zamaskowane). */
  reveal?: boolean;
  /** Dopisek do etykiety i nazwy dostępnej: „(wymagane)” albo „(opcjonalnie)”. */
  marker?: "required" | "optional";
  /** Ref do TextInput — pozwala przenieść fokus do następnego pola (returnKeyType "next"). */
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
};

/** Pole tekstowe z etykietą nad polem, podpowiedzią i błędem. */
export function Field({ label, hint, error, numeric, reveal, marker, inputRef, style, onFocus, onBlur, ...props }: FieldProps) {
  const { c } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const message = error ?? hint;
  const markedLabel = marker ? `${label} (${t(marker === "required" ? "common.required" : "common.optional")})` : label;
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="caption">{markedLabel}</AppText>
      <View>
        <TextInput
          ref={inputRef}
          accessibilityLabel={error ? `${markedLabel}, ${error}` : markedLabel}
          accessibilityHint={error ? undefined : hint}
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
              paddingLeft: space.md,
              paddingRight: reveal ? layout.touch + space.sm : space.md,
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
          {...(reveal ? { secureTextEntry: !shown } : {})}
        />
        {reveal ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shown ? t("auth.fields.passwordConceal") : t("auth.fields.passwordReveal")}
            onPress={() => setShown((v) => !v)}
            style={{ position: "absolute", top: 0, right: 0, bottom: 0, minWidth: layout.touch, minHeight: layout.touch, alignItems: "center", justifyContent: "center" }}
          >
            <AppText variant="label" tone="accent">
              {shown ? t("auth.fields.passwordHide") : t("auth.fields.passwordShow")}
            </AppText>
          </Pressable>
        ) : null}
      </View>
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
