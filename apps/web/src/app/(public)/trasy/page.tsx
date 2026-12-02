import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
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
  const graph = [
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("trasy.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={t("trasy.name")} lead={t("trasy.lead")} />
      <FreeNote />
      {routes.length === 0 ? (
        <EmptyState icon="races" text={t("trasy.empty")} />
      ) : (
        <ul className="flex max-w-prose flex-col gap-3">
          {routes.map((r) => (
            <li key={`${r.citySlug}/${r.id}`}>
              <Card as="div">
                <h2 className="text-lg font-semibold text-ink">{r.name}</h2>
                <p className="mt-0.5 text-sm text-muted">{r.city}</p>
                <p className="mt-2 text-md text-ink">
                  {t("trasy.distance")}: {nf.format(r.distanceKm)} km · {t("trasy.ascent")}: {r.ascentM} m · {t("trasy.surface")}: {t(`trasy.surfaces.${r.surface}`)}
                </p>
                <p className="mt-2 text-md text-ink">{r.notes}</p>
                <p className="mt-2 text-sm text-muted">{t("trasy.license")}</p>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <section aria-labelledby="trasy-next" className="flex max-w-prose flex-col gap-1 print:hidden">
        <h2 id="trasy-next" className="text-md font-semibold text-ink">{t("trasy.nextTitle")}</h2>
        <p className="text-sm text-muted">{t("trasy.nextText")}</p>
        <Link href={ROUTES_ROADMAP_HREF} className="inline-flex min-h-11 items-center text-md font-semibold text-accent underline">
          {t("trasy.nextLink")}
        </Link>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
