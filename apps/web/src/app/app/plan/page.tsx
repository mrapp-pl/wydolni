import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { PlanView } from "@/components/plan/PlanView";
import { PanelPage } from "@/components/panel/PanelPage";

export const metadata: Metadata = { title: t("panel.plan.title") };

export default function PlanPage() {
  return (
    <PanelPage title={t("panel.plan.title")}>
      <Suspense fallback={null}>
        <PlanView />
      </Suspense>
    </PanelPage>
  );
}
