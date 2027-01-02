import { useEffect } from "react";
import { useFonts } from "expo-font";
import { router, Stack, ThemeProvider, type ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { nativeFontFamily } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { ScreenMessage } from "@/components/ui/ScreenMessage";
import { ToastProvider } from "@/components/ui/Toast";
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

/** Błąd renderowania dowolnego ekranu: polski komunikat, ponowienie i powrót na start (szczegóły błędu nie trafiają na ekran). */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <ScreenMessage title={t("site.error.title")} lead={t("common.screenErrorLead")}>
      <Button label={t("common.retry")} onPress={() => void retry()} />
      <Button
        label={t("common.backToStart")}
        variant="secondary"
        onPress={() => {
          router.replace("/");
          void retry();
        }}
      />
    </ScreenMessage>
  );
}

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
      <ToastProvider>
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
        {/* Domyślne tytuły szczegółów: widać je i czytnik ekranu je odczytuje, zanim dane się wczytają albo gdy odczyt się nie uda. */}
        <Stack.Screen name="dziennik/[id]" options={{ title: t("nav.journal") }} />
        <Stack.Screen name="katalog/[kod]" options={{ title: t("nav.catalog") }} />
        <Stack.Screen name="start/[id]" options={{ title: t("nav.races") }} />
        <Stack.Screen name="trener" options={{ title: t("coachHub.talk.title"), headerBackButtonDisplayMode: "minimal" }} />
        <Stack.Screen name="trendy" options={{ title: t("nav.trends"), headerBackButtonDisplayMode: "minimal" }} />
        <Stack.Screen name="silownia" options={{ title: t("strength.athlete.title"), headerBackButtonDisplayMode: "minimal" }} />
        <Stack.Screen name="silownia-tydzien" options={{ title: t("strength.mobile.weekTitle"), headerBackButtonDisplayMode: "minimal" }} />
        <Stack.Screen name="silownia-plany" options={{ title: t("strength.ready.title"), headerBackButtonDisplayMode: "minimal" }} />
        <Stack.Screen name="silownia-historia" options={{ title: t("strength.history.title"), headerBackButtonDisplayMode: "minimal" }} />
        <Stack.Screen name="rok" options={{ title: t("journal.year.title"), headerBackButtonDisplayMode: "minimal" }} />
      </Stack>
      </ToastProvider>
    </ThemeProvider>
  );
}
