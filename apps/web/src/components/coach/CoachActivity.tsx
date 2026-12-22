"use client";

import { coachHubSections } from "@wydolni/core/coach-hub";
import { t } from "@wydolni/ui-tokens/i18n";
import { ActivityDetail } from "@/components/journal/ActivityDetail";
import { Loading } from "@/components/plan/ui";
import { Notice } from "@/components/ui/Notice";
import { useAthleteAccess } from "./access";
import { athleteHref } from "./sections";

/** One activity of a linked athlete: the journal's analysis cards read-only, plus the private thread. */
export function CoachActivity({ athleteId, activityId }: { athleteId: string; activityId: string }) {
  const { access, reload } = useAthleteAccess(athleteId);
  if (access.kind === "loading" || access.kind === "error") {
    return <Loading text={t("coachHub.hub.loading")} error={access.kind === "error"} onRetry={reload} />;
  }
  if (access.kind === "signed-out") return <Notice>{t("coachHub.list.signedOut")}</Notice>;
  if (access.kind === "no-access" || !coachHubSections(access.link.permissions).includes("activities")) {
    return <Notice>{t("coachHub.hub.noAccess")}</Notice>;
  }
  return (
    <ActivityDetail
      id={activityId}
      coach={{ athleteId, store: access.store, backHref: athleteHref(athleteId, "activities"), athleteName: access.link.displayName }}
    />
  );
}
