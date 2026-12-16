import type { ReactNode } from "react";
import { router } from "expo-router";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { LoadingState } from "@/components/ui/LoadingState";
import { Screen } from "@/components/ui/Screen";
import { useModuleOn } from "@/lib/modules";

/** Ekrany siłowni: z wyłączonym modułem bezpośredni link pokazuje krótką wskazówkę zamiast planu (nic nie jest kasowane). */
export function StrengthModuleGate({ children }: { children: ReactNode }) {
  const { on, ready } = useModuleOn("strength");
  if (!ready) return <Screen><LoadingState label={t("strength.athlete.loading")} /></Screen>;
  if (!on) {
    return (
      <Screen>
        <AppText variant="title">{t("strength.moduleOff.title")}</AppText>
        <AppText tone="muted">{t("strength.moduleOff.body")}</AppText>
        <Button label={t("strength.moduleOff.cta")} onPress={() => router.navigate("/wiecej/ustawienia")} />
      </Screen>
    );
  }
  return <>{children}</>;
}
