import { View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { ErrorText } from "./ErrorText";

/** Błąd wczytania danych ekranu: komunikat (alert) i przycisk ponowienia zamiast wiecznego „Wczytuję…”. */
export function LoadErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={{ gap: space.sm, alignItems: "flex-start" }}>
      <ErrorText>{t("common.loadError")}</ErrorText>
      <AppText tone="muted">{t("common.loadErrorHint")}</AppText>
      <Button variant="secondary" label={t("common.retry")} onPress={onRetry} />
    </View>
  );
}
