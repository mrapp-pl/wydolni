import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { PanelPage } from "@/components/panel/PanelPage";
import { AthleteSession } from "@/components/strength/AthleteSession";

export const metadata: Metadata = { title: t("strength.athlete.title") };

export default function StrengthAthletePage() {
  return (
    <PanelPage title={t("strength.athlete.title")} lead={t("strength.athlete.lead")}>
      <AthleteSession />
    </PanelPage>
  );
}
