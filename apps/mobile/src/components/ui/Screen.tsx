import type { ComponentRef, Ref } from "react";
import { useNavigation } from "expo-router";
import { Platform, ScrollView, type ScrollViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";

// Drag-to-dismiss on phones. RN-web runs "on-drag" on every scroll (also the one a focused field causes, or a mouse
// wheel), which blurs the field being typed in (#2244); the web build has no software keyboard to dismiss.
const KEYBOARD_DISMISS = Platform.OS === "ios" ? "interactive" : Platform.OS === "android" ? "on-drag" : "none";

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
      keyboardDismissMode={KEYBOARD_DISMISS}
      {...props}
    />
  );
}
