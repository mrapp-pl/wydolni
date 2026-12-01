import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { GoalsScreen } from "@/components/goals/GoalsScreen";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: t("goals.title") };

export default function GoalsPage() {
  return (
    <>
      <PageHeader title={t("goals.title")} lead={t("goals.lead")} />
      <GoalsScreen />
    </>
  );
}
