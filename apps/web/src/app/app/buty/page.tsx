import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { ShoesScreen } from "@/components/shoes/ShoesScreen";
import { PanelPage } from "@/components/panel/PanelPage";

export const metadata: Metadata = { title: t("panel.shoes.title") };

export default function ShoesPage() {
  return (
    <PanelPage title={t("panel.shoes.title")} lead={t("shoes.lead")} backToMore>
      <ShoesScreen />
    </PanelPage>
  );
}
