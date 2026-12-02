import { Stack, useRouter } from "expo-router";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { ScreenMessage } from "@/components/ui/ScreenMessage";

/** Nieznany adres lub link z zewnątrz: po polsku, z wyjściem na start (domyślny ekran jest po angielsku). */
export default function NotFound() {
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ title: t("site.notFound.title") }} />
      <ScreenMessage title={t("site.notFound.title")} lead={t("common.screenNotFoundLead")}>
        <Button label={t("common.backToStart")} onPress={() => router.replace("/")} />
      </ScreenMessage>
    </>
  );
}
