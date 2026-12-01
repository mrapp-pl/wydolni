import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { AssistantScreen } from "@/components/assistant/AssistantScreen";
import { BackToMore } from "@/components/plan/BackToMore";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: t("assistant.title") };

export default function AssistantPage() {
  return (
    <>
      <BackToMore />
      <PageHeader title={t("assistant.title")} lead={t("assistant.lead")} />
      <AssistantScreen />
    </>
  );
}
