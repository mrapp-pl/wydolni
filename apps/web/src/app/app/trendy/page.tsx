import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { ConsentGate } from "@/components/legal/ConsentGate";
import { TrendsScreen } from "@/components/goals/TrendsScreen";
import { PanelPage } from "@/components/panel/PanelPage";

export const metadata: Metadata = { title: t("goals.trends.title") };

export default function TrendsPage() {
  return (
    <PanelPage title={t("goals.trends.title")} lead={t("goals.trends.lead")} backToMore>
      <ConsentGate purpose="health_data">
        <TrendsScreen />
      </ConsentGate>
    </PanelPage>
  );
}
