import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { PlanView } from "@/components/plan/PlanView";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: t("panel.plan.title") };

export default function PlanPage() {
  return (
    <>
      <PageHeader title={t("panel.plan.title")} />
      <PlanView />
    </>
  );
}
