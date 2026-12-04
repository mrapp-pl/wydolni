import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { GoalsScreen } from "@/components/goals/GoalsScreen";
import { PanelPage } from "@/components/panel/PanelPage";

export const metadata: Metadata = { title: t("goals.title") };

export default function GoalsPage() {
  return (
    <PanelPage title={t("goals.title")} lead={t("goals.lead")}>
      <GoalsScreen />
    </PanelPage>
  );
}
