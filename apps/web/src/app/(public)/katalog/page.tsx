import type { Metadata } from "next";
import { CATALOG } from "@wydolni/core/catalog";
import { t } from "@wydolni/ui-tokens/i18n";
import { unitPath } from "@/components/calc/catalog";
import { CatalogBrowser } from "@/components/calc/CatalogBrowser";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = {
  title: t("calc.catalog.metaTitle"),
  description: t("calc.catalog.description"),
  alternates: { canonical: absoluteUrl("/katalog") },
  openGraph: {
    title: t("calc.catalog.metaTitle"),
    description: t("calc.catalog.description"),
    url: absoluteUrl("/katalog"),
    locale: "pl_PL",
    type: "website",
    images: [OG_IMAGE],
  },
};

export default function CatalogPage() {
  const graph = [
    {
      "@type": "CollectionPage",
      name: t("calc.catalog.title"),
      description: t("calc.catalog.description"),
      url: absoluteUrl("/katalog"),
      inLanguage: "pl-PL",
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: CATALOG.length,
        itemListElement: CATALOG.map((unit, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: `${unit.code} ${unit.name}`,
          url: absoluteUrl(unitPath(unit.code)),
        })),
      },
    },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.catalog.title"), path: "/katalog" },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.catalog.title")} lead={t("calc.catalog.lead")} />
      <CatalogBrowser />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
