import { Alert } from "react-native";
import { isFormDirty } from "@wydolni/core/form-dirty";
import { t } from "@wydolni/ui-tokens/i18n";

/**
 * Cancel on a half-filled form: an untouched form closes at once, a form with typed values asks "Discard?" first
 * (keep returns to the form with its values intact). Native alert: announced by screen readers, large buttons.
 */
export function cancelWithGuard(initial: Readonly<Record<string, string>>, current: Readonly<Record<string, string>>, message: string, onDiscard: () => void): void {
  if (!isFormDirty(initial, current)) {
    onDiscard();
    return;
  }
  Alert.alert(t("common.discardTitle"), message, [
    { text: t("common.discardKeep"), style: "cancel" },
    { text: t("common.discardAction"), style: "destructive", onPress: onDiscard },
  ]);
}
