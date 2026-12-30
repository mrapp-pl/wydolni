import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { PlanView } from "@/components/plan/PlanView";
import { PanelPage } from "@/components/panel/PanelPage";
import { GymInviteCard } from "@/components/strength/GymInviteCard";

export const metadata: Metadata = { title: t("panel.plan.title") };

export default function PlanPage() {
  return (
    <PanelPage title={t("panel.plan.title")}>
      <GymInviteCard className="mb-4" />
      <Suspense fallback={null}>
        <PlanView />
      </Suspense>
    </PanelPage>
  );
}
