import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { AssistantScreen } from "@/components/assistant/AssistantScreen";
import { PanelPage } from "@/components/panel/PanelPage";

export const metadata: Metadata = { title: t("assistant.title") };

export default function AssistantPage() {
  return (
    <PanelPage title={t("assistant.title")} lead={t("assistant.lead")} backToMore>
      <AssistantScreen />
    </PanelPage>
  );
}
