import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { CoachActivity } from "@/components/coach/CoachActivity";
import { Loading } from "@/components/plan/ui";

export const metadata: Metadata = { title: t("coachHub.detail.back") };

// One activity of a linked athlete, read-only (same shell for every id; the client reads it with the coach's session).
async function ForParams({ params }: { params: Promise<{ athleteId: string; activityId: string }> }) {
  const { athleteId, activityId } = await params;
  return <CoachActivity athleteId={athleteId} activityId={activityId} />;
}

export default function CoachActivityPage({ params }: PageProps<"/app/trener/podopieczni/[athleteId]/trening/[activityId]">) {
  return (
    <Suspense fallback={<Loading text={t("journal.loading")} />}>
      <ForParams params={params} />
    </Suspense>
  );
}
