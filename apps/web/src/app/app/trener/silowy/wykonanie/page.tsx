import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { PanelPage } from "@/components/panel/PanelPage";
import { StrengthModuleHint } from "@/components/strength/StrengthModuleHint";
import { StrengthExecution } from "@/components/strength/StrengthExecution";
import { StrengthVolumeCard } from "@/components/strength/StrengthVolumeCard";

export const metadata: Metadata = { title: t("strength.execution.title") };

export default function StrengthExecutionPage() {
  return (
    <PanelPage title={t("strength.execution.title")} lead={t("strength.execution.lead")} back={{ href: "/app/trener/silowy", label: t("strength.coach.title") }}>
      <StrengthModuleHint />
      <div className="flex flex-col gap-4">
        <StrengthExecution />
        <StrengthVolumeCard />
      </div>
    </PanelPage>
  );
}
