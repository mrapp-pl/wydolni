import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { PanelPage } from "@/components/panel/PanelPage";
import { ReadyPlans } from "@/components/strength/ReadyPlans";

export const metadata: Metadata = { title: t("strength.ready.title") };

export default function ReadyStrengthPlansPage() {
  return (
    <PanelPage title={t("strength.ready.title")} lead={t("strength.ready.lead")} back={{ href: "/app/silownia", label: t("strength.ready.back") }}>
      <ReadyPlans />
    </PanelPage>
  );
}
