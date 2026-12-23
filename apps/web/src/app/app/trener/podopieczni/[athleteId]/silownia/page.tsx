import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { PanelPage } from "@/components/panel/PanelPage";
import { CoachAthleteExecution } from "@/components/strength/CoachAthletes";

export const metadata: Metadata = { title: t("coachHub.strength.execTitle") };

// Strength execution of one athlete (moved here from /app/trener/podopieczni/[athleteId], which is now the hub).
// Same shell for every id (the client reads the athlete's plan with the coach's session), like /app/trener/[id].
async function ForParams({ params }: { params: Promise<{ athleteId: string }> }) {
  const { athleteId } = await params;
  return <CoachAthleteExecution athleteId={athleteId} />;
}

export default function CoachAthleteStrengthPage({ params }: PageProps<"/app/trener/podopieczni/[athleteId]/silownia">) {
  return (
    <PanelPage title={t("coachHub.strength.execTitle")} lead={t("strength.athletes.execLead")} back={{ href: "/app/trener/podopieczni", label: t("coachHub.list.title") }}>
      <Suspense fallback={<p className="text-md text-muted">{t("strength.athletes.loading")}</p>}>
        <ForParams params={params} />
      </Suspense>
    </PanelPage>
  );
}
