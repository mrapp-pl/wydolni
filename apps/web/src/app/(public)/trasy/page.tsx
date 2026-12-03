import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Card } from "@/components/ui/Card";
import { CardGrid, CardGridItem } from "@/components/ui/CardGrid";
import { ContentCard } from "@/components/ui/ContentCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { HubHeader } from "@/components/ui/HubHeader";
import { H2_CLASS, PAGE_STACK } from "@/components/ui/layout";
import { FreeNote } from "@/components/site/FreeNote";
import { readRouteCatalog } from "@/lib/route-catalog-files";

const PATH = "/trasy";
const TITLE = t("trasy.title");
const DESCRIPTION = t("trasy.lead");

/** Karta pomysłu „Trasy od biegaczy” na /roadmapa (kotwica `roadmap-item-<id>`). */
const ROUTES_ROADMAP_HREF = "/roadmapa#roadmap-item-trasy-od-biegaczy";

const nf = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 2 });

export function generateMetadata(): Metadata {
  const empty = readRouteCatalog().length === 0;
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: absoluteUrl(PATH) },
    // Pusty katalog = strona bez treści: poza wyszukiwarką, dopóki nie ma pierwszej trasy.
    robots: empty ? { index: false, follow: true } : undefined,
    openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function RoutesCatalogPage() {
  const routes = readRouteCatalog();
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("trasy.name"), path: PATH },
  ];
  const graph = [breadcrumbJsonLd(crumbs)];
  const byCity = new Map<string, typeof routes>();
  for (const r of routes) byCity.set(r.city, [...(byCity.get(r.city) ?? []), r]);

  return (
    <div className={PAGE_STACK}>
      <Breadcrumbs crumbs={crumbs} label={t("trasy.crumbsLabel")} />
      <HubHeader title={t("trasy.name")} lead={t("trasy.lead")} />
      <FreeNote />
      {routes.length === 0 ? (
        <>
          <EmptyState icon="races" text={t("trasy.empty")} />
          <section aria-labelledby="trasy-start" className={PAGE_STACK}>
            <h2 id="trasy-start" className={H2_CLASS}>{t("trasy.startTitle")}</h2>
            <CardGrid>
              <CardGridItem>
                <ContentCard variant="row" href="/poradniki/jak-zmierzyc-trase-biegowa" title={t("trasy.startGuideMeasure")} />
              </CardGridItem>
              <CardGridItem>
                <ContentCard variant="row" href="/poradniki/profil-wysokosciowy-trasy" title={t("trasy.startGuideProfile")} />
              </CardGridItem>
              <CardGridItem>
                <ContentCard variant="row" href="/kalkulatory/korekta-trasy" title={t("trasy.startCalc")} />
              </CardGridItem>
            </CardGrid>
          </section>
        </>
      ) : (
        [...byCity.entries()].map(([city, list]) => (
          <section key={city} aria-labelledby={`trasy-${list[0].citySlug}`} className="flex flex-col gap-3">
            <h2 id={`trasy-${list[0].citySlug}`} className={H2_CLASS}>{t("trasy.byCity", { city })}</h2>
            <CardGrid>
              {list.map((r) => (
                <CardGridItem key={`${r.citySlug}/${r.id}`}>
                  <Card as="div">
                    <h3 className="text-md font-semibold text-ink">{r.name}</h3>
                    <p className="mt-1 text-sm text-muted">
                      {t("trasy.distance")}: {nf.format(r.distanceKm)} km · {t("trasy.ascent")}: {r.ascentM} m · {t("trasy.surface")}: {t(`trasy.surfaces.${r.surface}`)}
                    </p>
                    <p className="mt-2 text-md text-ink">{r.notes}</p>
                    <p className="mt-2 text-xs text-muted">{t("trasy.license")}</p>
                  </Card>
                </CardGridItem>
              ))}
            </CardGrid>
          </section>
        ))
      )}
      <section aria-labelledby="trasy-next" className="flex max-w-prose flex-col gap-1 print:hidden">
        <h2 id="trasy-next" className="text-md font-semibold text-ink">{t("trasy.nextTitle")}</h2>
        <p className="text-sm text-muted">{t("trasy.nextText")}</p>
        <Link href={ROUTES_ROADMAP_HREF} className="inline-flex min-h-11 items-center text-md font-semibold text-accent underline">
          {t("trasy.nextLink")}
        </Link>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </div>
  );
}
