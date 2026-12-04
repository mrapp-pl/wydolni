import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { CARD_LINK, CARD_LINKED } from "@/components/ui/card-link";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { readCityPages } from "@/lib/city-catalog-files";

const PATH = "/bieganie";
const TITLE = t("bieganie.hubTitle");
const DESCRIPTION = t("bieganie.hubDescription");

export const instant = false;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

/** Index of the city pages: built from content/miasta, so a new city file appears here with no code change. */
export default function CitiesHubPage() {
  const cities = readCityPages();
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("bieganie.crumb"), path: PATH },
  ];
  const graph = [
    {
      "@type": "CollectionPage",
      name: TITLE,
      description: DESCRIPTION,
      url: absoluteUrl(PATH),
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      mainEntity: {
        "@type": "ItemList",
        itemListElement: cities.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, url: absoluteUrl(`${PATH}/${c.slug}`) })),
      },
    },
    breadcrumbJsonLd(crumbs),
  ];
  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={t("bieganie.hubH1")} lead={t("bieganie.hubLead")} />
      {cities.length === 0 ? (
        <p className="max-w-prose text-md text-muted">{t("bieganie.hubEmpty")}</p>
      ) : (
        <section aria-labelledby="cities-heading" className="flex flex-col gap-3">
          <h2 id="cities-heading" className="text-md font-semibold text-ink">
            {t("bieganie.hubCount")} ({cities.length})
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {cities.map((c) => (
              <li key={c.slug}>
                <Card as="div" className={CARD_LINKED}>
                  <h3 className="text-lg font-semibold text-ink">
                    <Link href={`${PATH}/${c.slug}`} className={CARD_LINK}>
                      {t("bieganie.h1", { locative: c.locative })}
                    </Link>
                  </h3>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="max-w-prose text-sm text-muted">
        <Link href="/pomoz" className="text-accent underline underline-offset-2">
          {t("bieganie.hubAdd")}
        </Link>
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
