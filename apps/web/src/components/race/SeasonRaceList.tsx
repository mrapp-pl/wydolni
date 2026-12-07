import Link from "next/link";
import { raceDistanceLabel, type CatalogRace } from "@wydolni/core/race-catalog";
import { t } from "@wydolni/ui-tokens/i18n";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { RaceIcsButton } from "@/components/race/RaceIcsButton";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { buttonClasses } from "@/components/ui/button-styles";
import { CARD_LINK, CARD_LINKED } from "@/components/ui/card-link";
import { RACE_SUGGEST_URL } from "@/lib/feedback-links";
import { formatDayLong } from "@/lib/format-day";
import { SectionTitle } from "@/components/ui/SectionTitle";

/**
 * Race cards of a season page (May long weekend, 11 November, New Year): one list, one card, one empty state,
 * so the season pages cannot drift apart again (UX direction decision 6 "same thing looks the same").
 */
export function SeasonRaceList({ races, emptyText }: { races: readonly CatalogRace[]; emptyText: string }) {
  if (races.length === 0) {
    return (
      <EmptyState
        icon="races"
        text={emptyText}
        action={
          <ExternalLink href={RACE_SUGGEST_URL} className={buttonClasses("primary", "md")}>
            {t("starty.add")}
          </ExternalLink>
        }
      />
    );
  }
  const ics = pickMessages(["starty.detail"]);
  return (
    <ol className="flex max-w-prose flex-col gap-3">
      {races.map((r) => (
        <li key={r.id}>
          <Card as="div" className={CARD_LINKED}>
            <SectionTitle size="lg">
              <Link href={`/starty/${r.id}`} className={CARD_LINK}>
                {r.name}
              </Link>
            </SectionTitle>
            <p className="mt-0.5 text-sm text-muted">
              <time dateTime={r.date}>{formatDayLong(r.date)}</time> · {r.city}
            </p>
            <p className="mt-2 text-md text-ink">
              {t("starty.distances")}: {r.distancesKm.map(raceDistanceLabel).join(", ")}
            </p>
            <p className="mt-2 text-sm text-muted">{t("starty.checked", { date: formatDayLong(r.checkedAt) })}</p>
            <div className="mt-3 flex flex-col gap-2">
              <Link href={`/starty/${r.id}`} className="relative z-10 inline-flex min-h-10 items-center text-accent underline underline-offset-2 pointer-coarse:min-h-11">
                {t("starty.newYear.card")}
              </Link>
              <div className="relative z-10">
                <RaceIcsButton race={r} messages={ics} />
              </div>
            </div>
          </Card>
        </li>
      ))}
    </ol>
  );
}
