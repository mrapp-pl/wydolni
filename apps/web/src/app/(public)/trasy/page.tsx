import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { readRouteCatalog } from "@/lib/route-catalog-files";

const PATH = "/trasy";
const TITLE = t("trasy.title");
const DESCRIPTION = t("trasy.lead");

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
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
