import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { RacesView } from "@/components/plan/RacesView";
import { PanelPage } from "@/components/panel/PanelPage";

export const metadata: Metadata = { title: t("panel.races.title") };

export default function RacesPage() {
  return (
    <PanelPage title={t("panel.races.title")} lead={t("races.lead")} backToMore>
      <RacesView />
    </PanelPage>
  );
}
