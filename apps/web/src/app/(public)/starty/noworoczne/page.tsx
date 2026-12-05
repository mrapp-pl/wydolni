import type { Metadata } from "next";
import Link from "next/link";
import { cacheLife } from "next/cache";
import { newYearRaces } from "@wydolni/core/race-catalog";
import { localDay } from "@wydolni/core/local-day";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, pageMetadata } from "@/components/calc/seo";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { SeasonRaceList } from "@/components/race/SeasonRaceList";
import { InShort } from "@/components/article/InShort";
import { PageHeader } from "@/components/ui/PageHeader";
import { readRaceCatalog } from "@/lib/race-catalog-files";
import { formatDayLong } from "@/lib/format-day";
import { FreeNote } from "@/components/site/FreeNote";

const PATH = "/starty/noworoczne";

/** Noworoczne starty (1–10.01) liczone raz na kilka godzin (dzień „dziś” w Europe/Warsaw). */
async function load() {
  "use cache";
  cacheLife("hours");
  return newYearRaces(readRaceCatalog(), localDay());
}

export async function generateMetadata(): Promise<Metadata> {
  const { year, races } = await load();
  const base = pageMetadata({ title: t("starty.newYear.title", { year }), description: t("starty.newYear.lead", { year }), path: PATH });
  // Brak startów = strona bez treści: poza wyszukiwarką, dopóki nie ma pierwszego.
  return races.length === 0 ? { ...base, robots: { index: false, follow: true } } : base;
}

export default async function NewYearRacesPage() {
  const { year, races } = await load();
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("starty.name"), path: "/starty" },
    { name: t("starty.newYear.breadcrumb"), path: PATH },
  ];
  const graph = [
    breadcrumbJsonLd(crumbs),
    {
      "@type": "ItemList",
      name: t("starty.newYear.name", { year }),
      itemListElement: races.map((r, i) => ({ "@type": "ListItem", position: i + 1, name: r.name, url: absoluteUrl(`/starty/${r.id}`) })),
    },
  ];

  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={t("starty.newYear.name", { year })} />
      <InShort>{t("starty.newYear.lead", { year })}</InShort>
      <FreeNote />
      <SeasonRaceList races={races} emptyText={t("starty.newYear.empty", { year })} />
      <p className="max-w-prose text-sm text-muted">{t("starty.newYear.footnote")}</p>
      <ul className="flex flex-wrap gap-2 text-sm">
        <li>
          <Link href="/starty" className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">
            {t("starty.newYear.allRaces")}
          </Link>
        </li>
        <li>
          <Link href="/postanowienie" className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">
            {t("starty.newYear.resolution")}
          </Link>
        </li>
      </ul>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
