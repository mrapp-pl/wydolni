import { View, type ViewProps } from "react-native";
import { borderWidth, radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";

/** Panel na tle ekranu: jedna lekka linia, bez cienia. Nie zagnieżdżaj kart w kartach. */
export function Card({ style, ...props }: ViewProps) {
  const { c } = useAppTheme();
  return (
    <View
      style={[
        {
          backgroundColor: c.surface,
          borderColor: c.line,
          borderWidth: borderWidth.hairline,
          borderRadius: radius.card,
          padding: space.lg,
          gap: space.md,
        },
        style,
      ]}
      {...props}
    />
  );
}
