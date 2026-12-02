import { Share } from "react-native";
import { shareMessage } from "@wydolni/core/share-message";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";

/** „Udostępnij wynik”: systemowe okno udostępniania z krótkim zdaniem i linkiem do kalkulatora na stronie. */
export function ShareResultButton({ intro, url }: { intro: string; url: string }) {
  const onPress = async () => {
    try {
      await Share.share({ message: shareMessage(intro, url).text });
    } catch {
      // Anulowanie albo brak okna udostępniania nie jest błędem dla użytkownika.
    }
  };
  return <Button variant="secondary" label={t("calc.mobile.share.button")} onPress={() => void onPress()} />;
}
