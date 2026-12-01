import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { CoachScreen } from "@/components/assistant/CoachScreen";
import { BackToMore } from "@/components/plan/BackToMore";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: t("assistant.coach.title") };

export default function CoachPage() {
  return (
    <>
      <BackToMore />
      <PageHeader title={t("assistant.coach.title")} lead={t("assistant.coach.lead")} />
      <CoachScreen />
    </>
  );
}
