import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { PanelPage } from "@/components/panel/PanelPage";
import { ExerciseBrowserLink, StrengthModuleHint } from "@/components/strength/StrengthModuleHint";
import { AthleteSession } from "@/components/strength/AthleteSession";
import { StrengthHistoryImport } from "@/components/strength/StrengthHistoryImport";

export const metadata: Metadata = { title: t("strength.athlete.title") };

export default function StrengthAthletePage() {
  return (
    <PanelPage title={t("strength.athlete.title")} lead={t("strength.athlete.lead")} action={<ExerciseBrowserLink />}>
      <StrengthModuleHint />
      <div className="flex flex-col gap-4">
        <AthleteSession />
        <StrengthHistoryImport />
      </div>
    </PanelPage>
  );
}
