import type { ComponentRef, Ref } from "react";
import { Platform, ScrollView, type ScrollViewProps } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";

/** Przewijany ekran z tłem i odstępami z tokenów. Nagłówek i zakładki dają nawigacja. */
export type ScreenHandle = ComponentRef<typeof ScrollView>;

export function Screen({ contentContainerStyle, scrollRef, ...props }: ScrollViewProps & { scrollRef?: Ref<ScreenHandle> }) {
  const { c } = useAppTheme();
  return (
    <ScrollView
      ref={scrollRef}
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={[{ padding: space.lg, gap: space.lg }, contentContainerStyle]}
      contentInsetAdjustmentBehavior="automatic"
      // Pierwszy dotyk w przycisk przy otwartej klawiaturze ma działać, a nie tylko ją zamykać (domyślnie "never").
      keyboardShouldPersistTaps="handled"
      // iOS: przy otwartej klawiaturze przewiń zawartość tak, by aktywne pole nie chowało się pod nią (Android robi to sam: adjustResize).
      automaticallyAdjustKeyboardInsets
      // Klawiatury numeryczne na iOS nie mają Return — przewinięcie ma ją zamknąć, by nie zasłaniała „Zapisz”.
      keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
      {...props}
    />
  );
}
