import type { ComponentRef, Ref } from "react";
import { useNavigation } from "expo-router";
import { Platform, ScrollView, type ScrollViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";

/** Przewijany ekran z tłem i odstępami z tokenów. Nagłówek i zakładki dają nawigacja. */
export type ScreenHandle = ComponentRef<typeof ScrollView>;

export function Screen({ contentContainerStyle, scrollRef, ...props }: ScrollViewProps & { scrollRef?: Ref<ScreenHandle> }) {
  const { c } = useAppTheme();
  const insets = useSafeAreaInsets();
  // Ekrany poza dolnymi zakładkami (stos): Android rysuje od krawędzi do krawędzi, więc bez tego ostatni element
  // zostaje pod paskiem gestów/przyciskami systemowymi. Zakładki same trzymają treść nad paskiem; iOS dolicza margines sam.
  const inTabs = useNavigation().getState()?.type === "tab";
  const bottomInset = Platform.OS === "android" && !inTabs ? insets.bottom : 0;
  return (
    <ScrollView
      ref={scrollRef}
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={[{ padding: space.lg, paddingBottom: space.lg + bottomInset, gap: space.lg }, contentContainerStyle]}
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
