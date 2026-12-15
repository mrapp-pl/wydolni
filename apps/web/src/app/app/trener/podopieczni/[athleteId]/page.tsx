import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { PanelPage } from "@/components/panel/PanelPage";
import { CoachAthleteExecution } from "@/components/strength/CoachAthletes";

export const metadata: Metadata = { title: t("strength.athletes.title") };

// Same shell for every id (the client reads the athlete's plan with the coach's session), like /app/trener/[id].
async function ForParams({ params }: { params: Promise<{ athleteId: string }> }) {
  const { athleteId } = await params;
  return <CoachAthleteExecution athleteId={athleteId} />;
}

export default function CoachAthletePage({ params }: PageProps<"/app/trener/podopieczni/[athleteId]">) {
  return (
    <PanelPage title={t("strength.athletes.title")} lead={t("strength.athletes.execLead")} back={{ href: "/app/trener/podopieczni", label: t("strength.athletes.title") }}>
      <Suspense fallback={<p className="text-md text-muted">{t("strength.athletes.loading")}</p>}>
        <ForParams params={params} />
      </Suspense>
    </PanelPage>
  );
}
