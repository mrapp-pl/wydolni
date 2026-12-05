import type { Metadata } from "next";
import Link from "next/link";
import { cacheLife } from "next/cache";
import { raceSeasonRaces, type RaceSeasonId } from "@wydolni/core/race-catalog";
import { localDay } from "@wydolni/core/local-day";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, pageMetadata } from "@/components/calc/seo";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { SeasonRaceList } from "@/components/race/SeasonRaceList";
import { InShort } from "@/components/article/InShort";
import { readRaceCatalog } from "@/lib/race-catalog-files";
import { formatDayLong } from "@/lib/format-day";
import { FreeNote } from "@/components/site/FreeNote";


/** Starty sezonu liczone raz na kilka godzin (dzień „dziś” w Europe/Warsaw). */
async function load(id: RaceSeasonId) {
  "use cache";
  cacheLife("hours");
  return raceSeasonRaces(readRaceCatalog(), id, localDay());
}

const pathOf = (id: RaceSeasonId) => `/starty/${id}`;

export async function seasonMetadata(id: RaceSeasonId): Promise<Metadata> {
  const { year, races } = await load(id);
  const base = pageMetadata({ title: t(`starty.season.${id}.title`, { year }), description: t(`starty.season.${id}.lead`, { year }), path: pathOf(id) });
  // Brak startów = strona bez treści: poza wyszukiwarką, dopóki nie ma pierwszego.
  return races.length === 0 ? { ...base, robots: { index: false, follow: true } } : base;
}

export async function SeasonRacesPage({ id }: { id: RaceSeasonId }) {
  const { year, races } = await load(id);
  const other: RaceSeasonId = id === "majowka" ? "11-listopada" : "majowka";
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
      <SeasonRaceList races={races} emptyText={t(`starty.season.${id}.empty`, { year })} />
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
