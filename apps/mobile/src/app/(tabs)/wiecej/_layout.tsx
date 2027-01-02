import { Stack } from "expo-router";
import { fontSize, nativeFontFamily } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";

export default function MoreLayout() {
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: nativeFontFamily.body.semibold },
        headerBackButtonDisplayMode: "minimal",
      }}
    >
      <Stack.Screen name="index" options={{ title: t("nav.more"), headerTitleStyle: { fontFamily: nativeFontFamily.body.bold, fontSize: fontSize.xl } }} />
      <Stack.Screen name="buty" options={{ title: t("nav.shoes") }} />
      <Stack.Screen name="kalkulatory" options={{ title: t("nav.calculators") }} />
      <Stack.Screen name="katalog" options={{ title: t("nav.catalog") }} />
      <Stack.Screen name="slownik" options={{ title: t("calc.glossary.name") }} />
      <Stack.Screen name="profil" options={{ title: t("nav.profile") }} />
      <Stack.Screen name="polaczenia" options={{ title: t("nav.connections") }} />
      <Stack.Screen name="ustawienia" options={{ title: t("nav.settings") }} />
      <Stack.Screen name="dokumenty" options={{ title: t("legal.screen.title") }} />
    </Stack>
  );
}
