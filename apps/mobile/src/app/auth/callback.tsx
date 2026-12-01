import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { t } from "@wydolni/ui-tokens/i18n";
import { FormMessage, TextButton } from "@/components/auth/parts";
import { AppText } from "@/components/ui/AppText";
import { Screen } from "@/components/ui/Screen";
import { supabase } from "@/lib/supabase";

const NEXT_SCREENS = { witaj: "/witaj", "nowe-haslo": "/nowe-haslo" } as const;

/**
 * Powrót z linku w e-mailu (wydolni://auth/callback?code=…): wymiana kodu PKCE na sesję i przejście dalej
 * (`next`: witaj po rejestracji, nowe-haslo po resecie, inaczej ekran „Dziś”).
 */
export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{ code?: string; next?: string; error_description?: string }>();
  const [exchangeFailed, setFailed] = useState(false);
  const failed = exchangeFailed || !supabase || typeof params.code !== "string";

  useEffect(() => {
    if (!supabase || typeof params.code !== "string") return;
    const next = params.next && params.next in NEXT_SCREENS ? NEXT_SCREENS[params.next as keyof typeof NEXT_SCREENS] : "/";
    supabase.auth.exchangeCodeForSession(params.code).then(
      ({ error }) => (error ? setFailed(true) : router.replace(next)),
      () => setFailed(true),
    );
  }, [params.code, params.next]);

  return (
    <Screen>
      {failed ? (
        <>
          <FormMessage message={{ tone: "bad", text: t("auth.login.linkError") }} />
          <TextButton label={t("auth.login.submit")} onPress={() => router.replace("/logowanie")} />
        </>
      ) : (
        <AppText tone="muted">{t("common.loading")}</AppText>
      )}
    </Screen>
  );
}
