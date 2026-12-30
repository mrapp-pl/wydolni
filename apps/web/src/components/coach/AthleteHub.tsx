"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { canAddZones, canEditRunningPlan, canEditStrengthPlan, canWriteCoachNote, coachHubSections, pickCoachHubSection, type CoachHubSection } from "@wydolni/core/coach-hub";
import { t } from "@wydolni/ui-tokens/i18n";
import { Loading } from "@/components/plan/ui";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { athleteSeenKey, markCommentsSeen } from "@/lib/comments-seen";
import { EndCoaching } from "./EndCoaching";
import { useAthleteAccess, type AthleteAccess } from "./access";
import { HubActivities, HubAnalysis } from "./HubActivities";
import { HubHealth } from "./HubHealth";
import { HubNutrition } from "./HubNutrition";
import { HubPlan } from "./HubPlan";
import { HubRaces } from "./HubRaces";
import { HubZones } from "./HubZones";
import { SECTION_ICON, athleteHref, athleteLabel, sectionFromSlug } from "./sections";

/** Strength stays on its own pages (execution and the editor), linked from the hub. */
function HubStrength({ athleteId, canEdit }: { athleteId: string; canEdit: boolean }) {
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle size="lg" note={t("coachHub.strength.lead")}>{t("coachHub.strength.title")}</SectionTitle>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={`/app/trener/podopieczni/${athleteId}/silownia`}>{t("coachHub.strength.open")}</ButtonLink>
        {canEdit ? (
          <ButtonLink variant="secondary" href={`/app/trener/podopieczni/${athleteId}/plan`}>
            {t("coachHub.strength.edit")}
          </ButtonLink>
        ) : (
          <p className="self-center text-sm text-muted">{t("coachHub.strength.readOnly")}</p>
        )}
      </div>
    </Card>
  );
}

function SectionNav({ athleteId, sections, active }: { athleteId: string; sections: readonly CoachHubSection[]; active: CoachHubSection }) {
  return (
    <nav aria-label={t("coachHub.hub.sections")}>
      <ul className="flex flex-wrap gap-2">
        {sections.map((s) => {
          const on = s === active;
          return (
            <li key={s}>
              <Link
                href={athleteHref(athleteId, s)}
                scroll={false}
                aria-current={on ? "page" : undefined}
                className={[
                  "flex min-h-11 items-center gap-1.5 rounded-pill border px-4 text-sm font-semibold",
                  on ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface text-ink hover:border-accent",
                ].join(" ")}
              >
                <Icon name={SECTION_ICON[s]} size={16} aria-hidden="true" />
                {t(`coachHub.section.${s}`)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function HubBody({ access, section }: { access: Extract<AthleteAccess, { kind: "ok" }>; section: string | null }) {
  const { link, store, client, coachId } = access;
  const sections = coachHubSections(link.permissions);
  const active = pickCoachHubSection(sectionFromSlug(section), sections);
  if (active === null) {
    return (
      <Card>
        <EmptyState icon="coach" text={t("coachHub.hub.nothingShared")} />
      </Card>
    );
  }
  return (
    <>
      <SectionNav athleteId={link.athleteId} sections={sections} active={active} />
      {active === "activities" ? <HubActivities client={client} store={store} athleteId={link.athleteId} coachId={coachId} /> : null}
      {active === "analysis" ? <HubAnalysis store={store} canReadHealth={link.permissions.includes("wellness_read")} /> : null}
      {active === "plan" ? (
        <HubPlan
          client={client}
          store={store}
          athleteId={link.athleteId}
          canNote={canWriteCoachNote(link.permissions)}
          canEdit={canEditRunningPlan(link.permissions)}
          zonesShared={link.permissions.includes("zones_read")}
        />
      ) : null}
      {active === "races" ? <HubRaces store={store} /> : null}
      {active === "zones" ? <HubZones client={client} athleteId={link.athleteId} coachId={coachId} canAdd={canAddZones(link.permissions)} /> : null}
      {active === "health" ? <HubHealth store={store} /> : null}
      {active === "nutrition" ? <HubNutrition store={store} /> : null}
      {active === "strength" ? <HubStrength athleteId={link.athleteId} canEdit={canEditStrengthPlan(link.permissions)} /> : null}
    </>
  );
}

/** One athlete the signed-in user coaches: name and the shared sections (`?sekcja=`), each only with its permission. */
export function AthleteHub({ athleteId }: { athleteId: string }) {
  const { access, reload } = useAthleteAccess(athleteId);
  const section = useSearchParams().get("sekcja");
  const opened = access.kind === "ok";
  useEffect(() => {
    if (opened) markCommentsSeen(athleteSeenKey(athleteId), new Date().toISOString());
  }, [opened, athleteId]);
  if (access.kind === "loading" || access.kind === "error") {
    return <Loading text={t("coachHub.hub.loading")} error={access.kind === "error"} onRetry={reload} />;
  }
  if (access.kind === "signed-out") return <Notice>{t("coachHub.list.signedOut")}</Notice>;
  if (access.kind === "no-access") return <Notice>{t("coachHub.hub.noAccess")}</Notice>;
  const name = athleteLabel(access.link);
  return (
    <>
      <h2 className="text-xl font-semibold text-ink [overflow-wrap:anywhere]">{name}</h2>
      <HubBody access={access} section={section} />
      <EndCoaching client={access.client} linkId={access.link.linkId} name={name} />
    </>
  );
}
