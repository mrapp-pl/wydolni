import { useState } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { FitbitImportCard } from "@/components/settings/FitbitImportCard";
import { GarminImportCard } from "@/components/settings/GarminImportCard";
import { PolarImportCard } from "@/components/settings/PolarImportCard";
import { WellnessCsvImportCard } from "@/components/settings/WellnessCsvImportCard";
import { NutritionCsvImportCard } from "@/components/settings/NutritionCsvImportCard";
import { ImportedDataCard } from "@/components/settings/ImportedDataCard";
import { Screen } from "@/components/ui/Screen";

/** Połączenia (ux-kierunek §5.7): import plików w jednym miejscu, tak jak `/app/polaczenia` w panelu web. */
export default function ConnectionsScreen() {
  const [importVersion, setImportVersion] = useState(0);
  return (
    <Screen>
      <AppText tone="muted">{t("settings.connections.lead")}</AppText>
      <GarminImportCard onSaved={() => setImportVersion((v) => v + 1)} />
      <FitbitImportCard onSaved={() => setImportVersion((v) => v + 1)} />
      <PolarImportCard onSaved={() => setImportVersion((v) => v + 1)} />
      <WellnessCsvImportCard onSaved={() => setImportVersion((v) => v + 1)} />
      <NutritionCsvImportCard />
      <ImportedDataCard refreshKey={importVersion} />
    </Screen>
  );
}
