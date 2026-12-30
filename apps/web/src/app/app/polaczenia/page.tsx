import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { ConnectionsList } from "@/components/settings/ConnectionsList";
import { ImportedDataSummary } from "@/components/settings/ImportedDataSummary";
import { GarminImportCard } from "@/components/settings/GarminImportCard";
import { AppleHealthImportCard } from "@/components/settings/AppleHealthImportCard";
import { FitbitImportCard } from "@/components/settings/FitbitImportCard";
import { PolarImportCard } from "@/components/settings/PolarImportCard";
import { WellnessCsvImportCard } from "@/components/settings/WellnessCsvImportCard";
import { ImportPicker } from "@/components/settings/ImportPicker";
import { ConsentGate } from "@/components/legal/ConsentGate";
import { PanelPage } from "@/components/panel/PanelPage";
import { PANEL_STACK } from "@/components/ui/layout";

export const metadata: Metadata = { title: t("settings.connections.title") };

export default function ConnectionsPage() {
  return (
    <PanelPage title={t("settings.connections.title")} lead={t("settings.connections.lead")} back={{ href: "/app/ustawienia", label: t("panel.settings.title") }}>
      <ImportPicker />
      <ConnectionsList />
      <ImportedDataSummary />
      {/* Sleep, heart rate, HRV and weight are health data (GDPR art. 9): the imports open after the same consent as the forms. */}
      <div id="health-imports" className={PANEL_STACK}>
        <ConsentGate purpose="health_data">
          <GarminImportCard />
          <AppleHealthImportCard />
          <FitbitImportCard />
          <WellnessCsvImportCard />
        </ConsentGate>
      </div>
      {/* Polar brings workouts only, so it stands outside the health consent. */}
      <PolarImportCard />
    </PanelPage>
  );
}
