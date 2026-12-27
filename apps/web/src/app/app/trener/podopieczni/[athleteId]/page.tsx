import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { AthleteHub } from "@/components/coach/AthleteHub";
import { PanelPage } from "@/components/panel/PanelPage";
import { Loading } from "@/components/plan/ui";

export const metadata: Metadata = { title: t("coachHub.hub.title") };

// Same shell for every id: the client reads the link and the athlete's rows with the coach's session (RLS decides).
// The strength execution view that lived here moved to ./silownia (linked from the "Siłownia" section).
async function ForParams({ params }: { params: Promise<{ athleteId: string }> }) {
  const { athleteId } = await params;
  return <AthleteHub athleteId={athleteId} />;
}

export default function CoachAthleteHubPage({ params }: PageProps<"/app/trener/podopieczni/[athleteId]">) {
  return (
    <PanelPage title={t("coachHub.hub.title")} lead={t("coachHub.hub.lead")} back={{ href: "/app/trener/podopieczni", label: t("coachHub.hub.back") }}>
      <Suspense fallback={<Loading text={t("coachHub.hub.loading")} />}>
        <ForParams params={params} />
      </Suspense>
    </PanelPage>
  );
}
