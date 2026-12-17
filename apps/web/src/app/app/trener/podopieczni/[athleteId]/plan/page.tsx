import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { PanelPage } from "@/components/panel/PanelPage";
import { CoachAthleteEditor } from "@/components/strength/CoachAthletes";

export const metadata: Metadata = { title: t("strength.athletes.editPlan") };

// Same shell for every id (the client opens the athlete's plan with the coach's session), like the execution view.
async function ForParams({ params }: { params: Promise<{ athleteId: string }> }) {
  const { athleteId } = await params;
  return <CoachAthleteEditor athleteId={athleteId} />;
}

export default function CoachAthletePlanPage({ params }: PageProps<"/app/trener/podopieczni/[athleteId]/plan">) {
  return (
    <PanelPage title={t("strength.athletes.editPlan")} lead={t("strength.athletes.editLead")} back={{ href: "/app/trener/podopieczni", label: t("strength.athletes.title") }}>
      <Suspense fallback={<p className="text-md text-muted">{t("strength.athletes.loading")}</p>}>
        <ForParams params={params} />
      </Suspense>
    </PanelPage>
  );
}
