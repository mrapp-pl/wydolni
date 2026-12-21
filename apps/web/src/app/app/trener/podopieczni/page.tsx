import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { InviteAthleteCard } from "@/components/coach-invite/InviteAthleteCard";
import { PanelPage } from "@/components/panel/PanelPage";
import { CoachAthletes } from "@/components/strength/CoachAthletes";

export const metadata: Metadata = { title: t("strength.athletes.title") };

export default function CoachAthletesPage() {
  return (
    <PanelPage title={t("strength.athletes.title")} lead={t("strength.athletes.lead")} back={{ href: "/app/trener", label: t("assistant.coach.title") }}>
      <InviteAthleteCard />
      <CoachAthletes />
    </PanelPage>
  );
}
