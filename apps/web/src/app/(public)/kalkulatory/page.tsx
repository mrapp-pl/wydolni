import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcHub } from "@/components/calc/CalcHub";
import { CalcMoreGroup } from "@/components/calc/CalcMoreGroup";
import { CALCULATORS } from "@/components/calc/registry";
import { itemListJsonLd } from "@wydolni/core";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { JanuaryBlock } from "@/components/calc/JanuaryBlock";
import { CalcSuggestLink } from "@/components/site/CalcSuggestLink";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = {
  title: t("calc.index.title"),
  description: t("calc.index.lead"),
  alternates: { canonical: absoluteUrl("/kalkulatory") },
  openGraph: {
    title: t("calc.index.title"),
    description: t("calc.index.lead"),
    url: absoluteUrl("/kalkulatory"),
    locale: "pl_PL",
    type: "website",
    images: [OG_IMAGE],
  },
};

export default function CalculatorsPage() {
  const graph = [
    {
      "@type": "CollectionPage",
      name: t("calc.index.title"),
      description: t("calc.index.lead"),
      url: absoluteUrl("/kalkulatory"),
      inLanguage: "pl-PL",
      mainEntity: itemListJsonLd(
        CALCULATORS.map((c) => ({ name: t(`calc.calculators.${c.id}.name`), url: absoluteUrl(`/kalkulatory/${c.slug}`) })),
      ),
    },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
    ]),
  ];
  return (
    <>
      <PageHeader decor title={t("calc.index.title")} lead={t("calc.index.lead")} />
      <JanuaryBlock
        title={t("site.january.title")}
        lead={t("site.january.lead")}
        links={[
          { href: "/postanowienie", label: t("site.january.resolution") },
          { href: "/kalkulatory/wyzwanie-miesieczne", label: t("site.january.challenge") },
          { href: "/poradniki/jak-zaczac-biegac", label: t("site.january.guide") },
        ]}
      />
      <CalcHub basePath="/kalkulatory" />
      <CalcMoreGroup />
      <CalcSuggestLink />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
