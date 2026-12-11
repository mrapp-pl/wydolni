import { AccountSettings } from "@/components/settings/AccountSettings";
import { ModulesSettings } from "@/components/settings/ModulesSettings";
import { DataSettings } from "@/components/settings/DataSettings";
import { Screen } from "@/components/ui/Screen";

/** Konto i dane. Importy plików mieszkają w „Połączenia” (ux-kierunek §5.7), tak jak w panelu web. */
export default function SettingsScreen() {
  return (
    <Screen>
      <AccountSettings />
      <ModulesSettings />
      <DataSettings />
    </Screen>
  );
}
