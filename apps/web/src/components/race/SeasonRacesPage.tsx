import type { Metadata } from "next";
import Link from "next/link";
import { cacheLife } from "next/cache";
import { raceDistanceLabel, raceSeasonRaces, type RaceSeasonId } from "@wydolni/core/race-catalog";
import { localDay } from "@wydolni/core/local-day";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, pageMetadata } from "@/components/calc/seo";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { RaceIcsButton } from "@/components/race/RaceIcsButton";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClasses } from "@/components/ui/button-styles";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { InShort } from "@/components/article/InShort";
import { RACE_SUGGEST_URL } from "@/lib/feedback-links";
import { readRaceCatalog } from "@/lib/race-catalog-files";
import { formatDayLong } from "@/lib/format-day";
import { FreeNote } from "@/components/site/FreeNote";
import { CARD_LINK, CARD_LINKED } from "@/components/ui/card-link";


/** Starty sezonu liczone raz na kilka godzin (dzień „dziś” w Europe/Warsaw). */
async function load(id: RaceSeasonId) {
  "use cache";
  cacheLife("hours");
  return raceSeasonRaces(readRaceCatalog(), id, localDay());
}

/** The sibling season linked from each hub (spring and autumn holidays, December pair). */
const OTHER_SEASON: Record<RaceSeasonId, RaceSeasonId> = { majowka: "11-listopada", "11-listopada": "majowka", mikolajki: "sylwester", sylwester: "mikolajki" };

const pathOf = (id: RaceSeasonId) => `/starty/${id}`;

export async function seasonMetadata(id: RaceSeasonId): Promise<Metadata> {
  const { year, races } = await load(id);
  const base = pageMetadata({ title: t(`starty.season.${id}.title`, { year }), description: t(`starty.season.${id}.lead`, { year }), path: pathOf(id) });
  // Brak startów = strona bez treści: poza wyszukiwarką, dopóki nie ma pierwszego.
  return races.length === 0 ? { ...base, robots: { index: false, follow: true } } : base;
}

export async function SeasonRacesPage({ id }: { id: RaceSeasonId }) {
  const ics = pickMessages(["starty.detail"]);
  const { year, races } = await load(id);
  const other = OTHER_SEASON[id];
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("starty.name"), path: "/starty" },
    { name: t(`starty.season.${id}.breadcrumb`), path: pathOf(id) },
  ];
  const graph = [
    breadcrumbJsonLd(crumbs),
    {
      "@type": "ItemList",
      name: t(`starty.season.${id}.name`, { year }),
      itemListElement: races.map((r, i) => ({ "@type": "ListItem", position: i + 1, name: r.name, url: absoluteUrl(`/starty/${r.id}`) })),
    },
  ];

  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={t(`starty.season.${id}.name`, { year })} />
      <InShort>{t(`starty.season.${id}.lead`, { year })}</InShort>
      <FreeNote />
      {races.length === 0 ? (
        <EmptyState
          icon="races"
          text={t(`starty.season.${id}.empty`, { year })}
          action={
            <ExternalLink href={RACE_SUGGEST_URL} className={buttonClasses("primary", "md")}>
              {t("starty.add")}
            </ExternalLink>
          }
        />
      ) : (
        <ol className="flex max-w-prose flex-col gap-3">
          {races.map((r) => (
            <li key={r.id}>
              <Card as="div" className={CARD_LINKED}>
                <h2 className="text-lg font-semibold text-ink">
                  <Link href={`/starty/${r.id}`} className={CARD_LINK}>
                    {r.name}
                  </Link>
                </h2>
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
      )}
      <p className="max-w-prose text-sm text-muted">{t("starty.newYear.footnote")}</p>
      <ul className="flex flex-wrap gap-2 text-sm">
        <li>
          <Link href="/starty" className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">
            {t("starty.newYear.allRaces")}
          </Link>
        </li>
        <li>
          <Link href={pathOf(other)} className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">
            {t(`starty.season.${other}.other`)}
          </Link>
        </li>
        <li>
          <Link href="/starty/noworoczne" className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">
            {t("starty.newYear.breadcrumb")}
          </Link>
        </li>
      </ul>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
