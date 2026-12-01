import { Text, type TextProps } from "react-native";
import {
  fontSize,
  isHeadingStyle,
  lineHeight,
  nativeFontFamily,
  textStyles,
  type ColorToken,
  type TextStyleName,
} from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";

type AppTextProps = TextProps & {
  variant?: TextStyleName;
  tone?: Extract<ColorToken, "ink" | "muted" | "accent" | "onAccent" | "ok" | "warn" | "bad">;
};

/** Tekst z typografii tokenów. Warianty `number*` = cyfry tabelaryczne Figtree. */
export function AppText({ variant = "body", tone = "ink", style, ...props }: AppTextProps) {
  const { c } = useAppTheme();
  const spec = textStyles[variant];
  const family = nativeFontFamily[spec.numeric ? "numeric" : "body"][spec.weight];
  return (
    <Text
      accessibilityRole={isHeadingStyle(variant) ? "header" : undefined}
      style={[
        {
          color: c[tone],
          fontFamily: family,
          fontSize: fontSize[spec.size],
          lineHeight: lineHeight[spec.size],
          fontVariant: spec.numeric ? ["tabular-nums"] : undefined,
        },
        style,
      ]}
      {...props}
    />
  );
}
