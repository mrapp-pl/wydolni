import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcIndex, CityPagesLinks, PaceTablesLinks, QuickStartCards, TempoTargetsLinks } from "@/components/calc/CalcIndex";
import { CALCULATORS } from "@/components/calc/registry";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { TOOLS } from "@/lib/tools";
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
      mainEntity: {
        "@type": "ItemList",
        itemListElement: CALCULATORS.map((c, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: t(`calc.calculators.${c.id}.name`),
          url: absoluteUrl(`/kalkulatory/${c.slug}`),
        })),
      },
    },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.index.title")} lead={t("calc.index.lead")} />
      <JanuaryBlock
        title={t("site.january.title")}
        lead={t("site.january.lead")}
        links={[
          { href: "/postanowienie", label: t("site.january.resolution") },
          { href: "/kalkulatory/wyzwanie-miesieczne", label: t("site.january.challenge") },
          { href: "/poradniki/jak-zaczac-biegac", label: t("site.january.guide") },
        ]}
      />
      <QuickStartCards />
      <CalcIndex basePath="/kalkulatory" />
      <TempoTargetsLinks />
      <PaceTablesLinks />
      <CityPagesLinks />
      <p className="text-md text-ink">
        <Link href="/kalkulatory/trail" className="font-semibold text-accent underline underline-offset-2">
          {t("calc.trailHub.name")}
        </Link>
        : {t("calc.trailHub.lead")}
      </p>
      <p className="text-md text-ink">
        <Link href="/kalkulatory/wyzwanie-4-tygodnie" className="font-semibold text-accent underline underline-offset-2">
          {t("calc.couchChallenge.title")}
        </Link>
        : {t("calc.couchChallenge.lead")}
      </p>
      <p className="text-md text-ink">
        <Link href="/narzedzia" className="font-semibold text-accent underline underline-offset-2">
          {t("calc.index.toolsTitle")}
        </Link>
        : {t("calc.index.toolsLead")}
      </p>
      {TOOLS.map((tool) => (
        <p key={tool.slug} className="text-md text-ink">
          <Link href={`/narzedzia/${tool.slug}`} className="font-semibold text-accent underline underline-offset-2">
            {t(`calc.${tool.key}.title`)}
          </Link>
          : {t(`calc.${tool.key}.lead`)}
        </p>
      ))}
      <CalcSuggestLink />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
