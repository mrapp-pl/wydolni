import { useEffect } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";
import { onboardingComplete, pendingAcceptances } from "@wydolni/data/account-remote";
import { dismissMigration, pendingMigration } from "@wydolni/data/migrate";
import { createProfileRepo } from "@wydolni/data/profile";
import { activeBackend } from "@wydolni/data/remote";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { useAccount } from "@/lib/account";
import { store } from "@/lib/data";
import { supabase } from "@/lib/supabase";

/**
 * Po zalogowaniu: bez ukończonego onboardingu albo bez akceptacji bieżących Dokumentów → ekran „Witaj”
 * (bez wieku 16+ RLS nie przyjmie zapisu);
 * z danymi trybu lokalnego na telefonie → pytanie o przeniesienie (szczegóły i postęp w Ustawieniach → Konto).
 */
export function useAccountGate() {
  const account = useAccount();
  const userId = account.status === "signedIn" ? account.userId : null;

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    (async () => {
      const profile = await createProfileRepo(store).get();
      if (!alive) return;
      // Brak akceptacji bieżącej wersji Dokumentów (nowe konto albo zmiana Regulaminu) też prowadzi na „Witaj”.
      const docs = supabase ? await pendingAcceptances(supabase).catch(() => []) : [];
      if (!alive) return;
      if (!onboardingComplete(profile) || docs.length > 0) {
        router.replace("/witaj");
        return;
      }
      const backend = await activeBackend(store);
      if (!backend) return;
      const found = await pendingMigration(store, backend);
      if (!alive || found.total === 0 || found.dismissed) return;
      Alert.alert(t("auth.account.migrate.title"), t("auth.account.migrate.lead", { records: tp("settings.data.records", found.total) }), [
        { text: t("auth.account.migrate.dismiss"), style: "cancel", onPress: () => void dismissMigration(store, backend) },
        { text: t("auth.account.migrate.action"), onPress: () => router.navigate("/wiecej/ustawienia") },
      ]);
    })().catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [userId]);
}
