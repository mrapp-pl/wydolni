import { Stack, useLocalSearchParams } from "expo-router";
import { t } from "@wydolni/ui-tokens/i18n";
import { RaceHubScreen } from "@/components/race/RaceHubScreen";

/** „Mój start” (poza zakładkami — nagłówek i powrót daje główny Stack). */
export default function RaceHubRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={{ title: t("races.hub.open") }} />
      <RaceHubScreen id={id} />
    </>
  );
}
