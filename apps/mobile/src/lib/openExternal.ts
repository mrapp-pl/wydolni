import { Alert, Linking } from "react-native";
import { attempt } from "@wydolni/data/attempt";
import { t } from "@wydolni/ui-tokens/i18n";

/** Opens a URL in the system handler; when nothing can open it, shows a short message instead of an unhandled rejection. */
export async function openExternal(url: string): Promise<void> {
  const result = await attempt(() => Linking.openURL(url));
  if (!result.ok) Alert.alert(t("common.openLinkError"));
}
