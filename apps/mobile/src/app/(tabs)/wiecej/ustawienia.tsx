import { AccountSettings } from "@/components/settings/AccountSettings";
import { GarminImportCard } from "@/components/settings/GarminImportCard";
import { DataSettings } from "@/components/settings/DataSettings";
import { Screen } from "@/components/ui/Screen";

export default function SettingsScreen() {
  return (
    <Screen>
      <AccountSettings />
      <GarminImportCard />
      <DataSettings />
    </Screen>
  );
}
