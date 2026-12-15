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
import { PanelPage } from "@/components/panel/PanelPage";

export const metadata: Metadata = { title: t("settings.connections.title") };

export default function ConnectionsPage() {
  return (
    <PanelPage title={t("settings.connections.title")} lead={t("settings.connections.lead")} back={{ href: "/app/ustawienia", label: t("panel.settings.title") }}>
      <ImportPicker />
      <ConnectionsList />
      <ImportedDataSummary />
      <GarminImportCard />
      <AppleHealthImportCard />
      <FitbitImportCard />
      <PolarImportCard />
      <WellnessCsvImportCard />
    </PanelPage>
  );
}
