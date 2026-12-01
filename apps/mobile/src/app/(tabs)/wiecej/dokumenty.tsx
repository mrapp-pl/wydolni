import { ConsentsSettings } from "@/components/legal/ConsentsSettings";
import { DocumentsList } from "@/components/legal/DocumentsList";
import { HealthDisclaimer } from "@/components/legal/HealthDisclaimer";
import { Screen } from "@/components/ui/Screen";

/** Więcej → Dokumenty i zgody: Dokumenty (wersja webowa) i zgody art. 9 jak w Ustawieniach na web. */
export default function DocumentsScreen() {
  return (
    <Screen>
      <ConsentsSettings />
      <DocumentsList />
      <HealthDisclaimer kind="general" />
    </Screen>
  );
}
