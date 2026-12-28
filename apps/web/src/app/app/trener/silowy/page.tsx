import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { PanelPage } from "@/components/panel/PanelPage";
import { ExerciseBrowserLink, StrengthModuleHint } from "@/components/strength/StrengthModuleHint";
import { StrengthEditor } from "@/components/strength/StrengthEditor";

export const metadata: Metadata = { title: t("strength.coach.title") };

export default function StrengthCoachPage() {
  return (
    <PanelPage title={t("strength.coach.title")} lead={t("strength.coach.lead")} back={{ href: "/app/trener", label: t("assistant.coach.title") }} action={<ExerciseBrowserLink />}>
      <StrengthModuleHint />
      <StrengthEditor />
    </PanelPage>
  );
}
