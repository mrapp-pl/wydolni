import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { CoachAthleteList } from "@/components/coach/AthleteList";
import { InviteAthleteCard } from "@/components/coach-invite/InviteAthleteCard";
import { NameHint } from "@/components/coach-invite/NameHint";
import { PanelPage } from "@/components/panel/PanelPage";

export const metadata: Metadata = { title: t("coachHub.list.title") };

export default function CoachAthletesPage() {
  return (
    <PanelPage title={t("coachHub.list.title")} lead={t("coachHub.list.lead")} backToMore>
      <CoachAthleteList invite={<><NameHint /><InviteAthleteCard /></>} />
    </PanelPage>
  );
}
