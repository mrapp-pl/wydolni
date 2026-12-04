import type { Metadata } from "next";
import Link from "next/link";
import { itemListJsonLd } from "@wydolni/core";
import { REP_TIME_TABLE_SLUG, TRACK_TIME_PAGE_DISTANCES_M, trackTimeSlug } from "@wydolni/core/track-splits";
import { DISTANCE_IN_TIME_MINUTES, MILE_PACE_REVERSE_SLUG, MILE_PACE_TABLE_SLUG, PACE_PAGES, PACE_TABLE_DISTANCES, distanceInTimeSlug, pacePageData, pacePageSlug } from "@wydolni/core/pace-table";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { t } from "@wydolni/ui-tokens/i18n";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";

const title = tc("calc.paceTable.hub.title");
const description = tc("calc.paceTable.hub.description");

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: absoluteUrl("/tabela-tempa") },
  openGraph: { title, description, url: absoluteUrl("/tabela-tempa"), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

const pill = "flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line";

/** Wszystkie podstrony huba: [adres, nazwa] — jedno źródło dla listy linków i ItemList JSON-LD. */
function hubEntries() {
  return {
    distances: PACE_TABLE_DISTANCES.map((d) => ({
      href: `/tabela-tempa/${d.slug}`,
      label: tc(`calc.paceTable.items.${d.slug}.name` as ContentKey),
    })),
    times: DISTANCE_IN_TIME_MINUTES.map((m) => ({
      href: `/tabela-tempa/${distanceInTimeSlug(m)}`,
      label: tc("calc.paceTable.distanceInTime.linkTimeName", { minutes: m }),
    })),
    paces: PACE_PAGES.map((p) => ({
      href: `/tabela-tempa/${pacePageSlug(p)}`,
      label: tc("calc.paceTable.pacePage.linkPaceName", { pace: pacePageData(p)?.pace ?? "" }),
    })),
  };
}

export default function PaceTablesHubPage() {
  const { distances, times, paces } = hubEntries();
  const trackLinks = [
    { href: `/tabela-tempa/${REP_TIME_TABLE_SLUG}`, label: tc("calc.paceTable.repTable.name") },
    ...TRACK_TIME_PAGE_DISTANCES_M.map((m) => ({ href: `/tabela-tempa/${trackTimeSlug(m)}`, label: tc("calc.paceTable.trackTime.name", { m }) })),
  ];
  const calcLinks = [
    { href: calcPath("pace"), label: tc("calc.paceTable.linkPace") },
    { href: calcPath("predict"), label: tc("calc.paceTable.linkPredict") },
    { href: calcPath("shortPace"), label: tc("calc.paceTable.linkShort") },
    { href: `/tabela-tempa/${MILE_PACE_TABLE_SLUG}`, label: tc("calc.paceTable.mileTable.name") },
    { href: `/tabela-tempa/${MILE_PACE_REVERSE_SLUG}`, label: tc("calc.paceTable.mileReverse.name") },
    { href: "/tempo", label: tc("calc.paceTable.hubLink") },
  ];
  const allLinks = [...distances, ...times, ...paces, ...trackLinks];
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: tc("calc.paceTable.homeCrumb"), path: "/tabela-tempa" },
  ];
  const graph = [
    {
      "@type": "WebPage",
      name: title,
      description,
      url: absoluteUrl("/tabela-tempa"),
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      dateModified: CONTENT_MODIFIED,
      publisher: publisherJsonLd(),
    },
    // Every sub-page is listed (the list is the page's content), so the default cap is lifted.
    itemListJsonLd(allLinks.map((e) => ({ name: e.label, url: absoluteUrl(e.href) })), allLinks.length),
    breadcrumbJsonLd(crumbs),
  ];

  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={title} lead={tc("calc.paceTable.hub.lead")} />
      <FreeNote />
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("calc.paceTable.hub.byDistanceTitle")}</h2>
        <ul className="flex flex-wrap gap-2">
          {distances.map((e) => (
            <li key={e.href}>
              <Link href={e.href} className={pill}>{e.label}</Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("calc.paceTable.hub.byTimeTitle")}</h2>
        <ul className="flex flex-wrap gap-2">
          {times.map((e) => (
            <li key={e.href}>
              <Link href={e.href} className={pill}>{e.label}</Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("calc.paceTable.hub.byPaceTitle")}</h2>
        <ul className="flex flex-wrap gap-2">
          {paces.map((e) => (
            <li key={e.href}>
              <Link href={e.href} className={pill}>{e.label}</Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("calc.paceTable.hub.trackTitle")}</h2>
        <ul className="flex flex-wrap gap-2">
          {trackLinks.map((e) => (
            <li key={e.href}>
              <Link href={e.href} className={pill}>{e.label}</Link>
            </li>
          ))}
        </ul>
      </section>
      <p className="max-w-prose text-xs text-muted">{tc("calc.paceTable.hub.disclaimer")}</p>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("calc.paceTable.linksTitle")}</h2>
        <ul className="flex flex-wrap gap-2">
          {calcLinks.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className={pill}>{l.label}</Link>
            </li>
          ))}
        </ul>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
