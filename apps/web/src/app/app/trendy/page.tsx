import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { ConsentGate } from "@/components/legal/ConsentGate";
import { BackToMore } from "@/components/plan/BackToMore";
import { TrendsScreen } from "@/components/goals/TrendsScreen";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: t("goals.trends.title") };

export default function TrendsPage() {
  return (
    <>
      <BackToMore />
      <PageHeader title={t("goals.trends.title")} lead={t("goals.trends.lead")} />
      <ConsentGate purpose="health_data">
        <TrendsScreen />
      </ConsentGate>
    </>
  );
}
