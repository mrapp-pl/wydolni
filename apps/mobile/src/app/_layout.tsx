import { useEffect } from "react";
import { useFonts } from "expo-font";
import { Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { nativeFontFamily } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { useAccountGate } from "@/components/auth/useAccountGate";
import {
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
  navigationTheme,
  useAppTheme,
} from "@/theme";

// Splash zostaje, dopóki nie wczytają się fonty — inaczej pierwszy ekran mignąłby fontem systemowym.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { scheme } = useAppTheme();
  useAccountGate();
  const [loaded, error] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <ThemeProvider value={navigationTheme(scheme)}>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerTitleStyle: { fontFamily: nativeFontFamily.body.semibold },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="komponenty" options={{ title: t("preview.title") }} />
        <Stack.Screen name="logowanie" options={{ title: t("auth.login.title") }} />
        <Stack.Screen name="rejestracja" options={{ title: t("auth.register.title") }} />
        <Stack.Screen name="reset-hasla" options={{ title: t("auth.reset.title") }} />
        <Stack.Screen name="nowe-haslo" options={{ title: t("auth.newPassword.title") }} />
        <Stack.Screen name="witaj" options={{ title: t("auth.onboarding.title"), headerBackVisible: false, gestureEnabled: false }} />
        <Stack.Screen name="auth/callback" options={{ title: t("auth.login.title") }} />
        <Stack.Screen name="trendy" options={{ title: t("nav.trends"), headerBackButtonDisplayMode: "minimal" }} />
      </Stack>
    </ThemeProvider>
  );
}
