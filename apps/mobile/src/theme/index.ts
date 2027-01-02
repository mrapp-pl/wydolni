import { useColorScheme } from "react-native";
import type { Theme } from "expo-router";
import { colors, nativeFontFamily, type ColorScheme, type Palette } from "@wydolni/ui-tokens";

/** Font Figtree ładowany przez expo-font (useFonts w src/app/_layout.tsx) pod nazwami z nativeFontFamily. */
export {
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
} from "@expo-google-fonts/figtree";

/** Motyw z ustawień systemu (jasny/ciemny). Ręczny wybór dojdzie w Ustawieniach. */
export function useAppTheme(): { scheme: ColorScheme; c: Palette } {
  const scheme: ColorScheme = useColorScheme() === "dark" ? "dark" : "light";
  return { scheme, c: colors[scheme] };
}

const body = nativeFontFamily.body;

/** Motyw nawigacji (nagłówki, zakładki, tło ekranów) zbudowany z tokenów. */
export function navigationTheme(scheme: ColorScheme): Theme {
  const c = colors[scheme];
  return {
    dark: scheme === "dark",
    colors: {
      primary: c.accent,
      background: c.bg,
      // Headers sit on the page itself, without a white bar; the tab bar sets its own surface.
      card: c.bg,
      text: c.ink,
      border: c.line,
      notification: c.bad,
    },
    fonts: {
      regular: { fontFamily: body.regular, fontWeight: "400" },
      medium: { fontFamily: body.medium, fontWeight: "500" },
      bold: { fontFamily: body.semibold, fontWeight: "600" },
      heavy: { fontFamily: body.bold, fontWeight: "700" },
    },
  };
}
