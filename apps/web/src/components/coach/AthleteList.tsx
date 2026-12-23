"use client";

import type { ReactNode } from "react";
import { coachSharedAreas } from "@wydolni/core/coach-hub";
import { t } from "@wydolni/ui-tokens/i18n";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import { NewNotesBadge } from "@/components/strength/CoachAthletes";
import { useAthletesNews } from "@/lib/coach-news";
import { useAthletes } from "./access";
import { newsParts } from "./news";
import { SECTION_ICON, SECTION_TONE, athleteHref } from "./sections";

/**
 * Athletes the signed-in user coaches (every active link, any permission) with what each shared.
 * `invite` (the coach-invite card) comes after them: whoever coaches someone already opens this screen for the list.
 */
export function CoachAthleteList({ invite }: { invite?: ReactNode }) {
  const { state, reload } = useAthletes();
  return (
    <>
      <AthletesBody state={state} reload={reload} />
      {state === null ? null : invite}
    </>
  );
}

/** What is new comes before what is shared; `empty:hidden` keeps the row away when there is nothing. */
function NewsBadges({ parts, children }: { parts: readonly string[]; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 empty:hidden">
      {parts.map((text) => (
        <Badge key={text} tone="accent">{text}</Badge>
      ))}
      {children}
    </div>
  );
}

function AthletesBody({ state, reload }: ReturnType<typeof useAthletes>) {
  const news = useAthletesNews(state?.kind === "ok" ? state : null);
  if (state === null) return <p className="text-md text-muted">{t("coachHub.list.loading")}</p>;
  if (state.kind === "signed-out") return <Notice>{t("coachHub.list.signedOut")}</Notice>;
  if (state.kind === "error") {
    return (
      <Card>
        <p className="text-md text-ink">{t("coachHub.list.loadError")}</p>
        <Button className="mt-3" onClick={reload}>{t("coachHub.list.retry")}</Button>
      </Card>
    );
  }
  if (state.athletes.length === 0) {
    return <EmptyState icon="coach" title={t("coachHub.list.emptyTitle")} text={t("coachHub.list.emptyText")} />;
  }
  return (
    <ul aria-label={t("coachHub.list.label")} className="flex flex-col gap-3">
      {state.athletes.map((a) => {
        const name = a.displayName || t("coachHub.list.unnamed");
        const areas = coachSharedAreas(a.permissions);
        return (
          <li key={a.linkId}>
            <Card className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-2">
                <p className="text-lg font-semibold text-ink">{name}</p>
                <NewsBadges parts={newsParts(news?.get(a.athleteId))}>
                  {areas.includes("strength") ? <NewNotesBadge athleteId={a.athleteId} /> : null}
                </NewsBadges>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="sr-only">{t("coachHub.list.shared")}:</span>
                  {areas.length === 0 ? <Badge tone="muted">{t("coachHub.list.nothingShared")}</Badge> : null}
                  {areas.map((area) => (
                    <Badge key={area} tone={SECTION_TONE[area]} icon={<Icon name={SECTION_ICON[area]} size={14} aria-hidden="true" />}>
                      {t(`coachHub.section.${area}`)}
                    </Badge>
                  ))}
                </div>
              </div>
              <ButtonLink href={athleteHref(a.athleteId)} aria-label={t("coachHub.list.openLabel", { name })}>
                {t("coachHub.list.open")}
              </ButtonLink>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
