import { AccountSettings } from "@/components/settings/AccountSettings";
import { DataSettings } from "@/components/settings/DataSettings";
import { Screen } from "@/components/ui/Screen";

export default function SettingsScreen() {
  return (
    <Screen>
      <AccountSettings />
      <DataSettings />
    </Screen>
  );
}
