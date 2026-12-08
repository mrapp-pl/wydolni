import { useState } from "react";
import { Share, View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";

/**
 * Explicit "share as text" button: opens the system share sheet with plain text built in `packages/core`.
 * Nothing is stored or sent by the app; cancelling is not an error, a missing share sheet gets an honest note.
 */
export function ShareTextButton({ label, text }: { label: string; text: string }) {
  const [failed, setFailed] = useState(false);
  const onPress = async () => {
    setFailed(false);
    try {
      await Share.share({ message: text });
    } catch {
      setFailed(true);
    }
  };
  return (
    <View style={{ gap: space.xs }}>
      <Button variant="secondary" label={label} onPress={() => void onPress()} />
      {failed ? <ErrorText>{t("plan.today.shareUnavailable")}</ErrorText> : null}
    </View>
  );
}
