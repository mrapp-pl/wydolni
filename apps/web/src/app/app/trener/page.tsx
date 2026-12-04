import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { CoachScreen } from "@/components/assistant/CoachScreen";
import { PanelPage } from "@/components/panel/PanelPage";

export const metadata: Metadata = { title: t("assistant.coach.title") };

export default function CoachPage() {
  return (
    <PanelPage title={t("assistant.coach.title")} lead={t("assistant.coach.lead")} backToMore>
      <CoachScreen />
    </PanelPage>
  );
}
