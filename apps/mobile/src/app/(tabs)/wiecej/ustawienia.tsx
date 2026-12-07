import { useState } from "react";
import { AccountSettings } from "@/components/settings/AccountSettings";
import { GarminImportCard } from "@/components/settings/GarminImportCard";
import { WellnessCsvImportCard } from "@/components/settings/WellnessCsvImportCard";
import { NutritionCsvImportCard } from "@/components/settings/NutritionCsvImportCard";
import { ImportedDataCard } from "@/components/settings/ImportedDataCard";
import { DataSettings } from "@/components/settings/DataSettings";
import { Screen } from "@/components/ui/Screen";

export default function SettingsScreen() {
  const [importVersion, setImportVersion] = useState(0);
  return (
    <Screen>
      <AccountSettings />
      <GarminImportCard onSaved={() => setImportVersion((v) => v + 1)} />
      <WellnessCsvImportCard onSaved={() => setImportVersion((v) => v + 1)} />
      <NutritionCsvImportCard />
      <ImportedDataCard refreshKey={importVersion} />
      <DataSettings />
    </Screen>
  );
}
