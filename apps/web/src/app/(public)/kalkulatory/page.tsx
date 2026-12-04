import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { CityPagesLinks, PaceTablesLinks, QuickStartCards, TempoTargetsLinks } from "@/components/calc/CalcIndex";
import { CalcHub } from "@/components/calc/CalcHub";
import { CALCULATORS } from "@/components/calc/registry";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { TOOLS } from "@/lib/tools";
import { JanuaryBlock } from "@/components/calc/JanuaryBlock";
import { CalcSuggestLink } from "@/components/site/CalcSuggestLink";
import { Disclosure } from "@/components/ui/Disclosure";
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
      <Disclosure summary={t("calc.index.tablesGroupTitle")}>
        <p className="mb-4 text-sm text-muted">{t("calc.index.tablesGroupLead")}</p>
        <div className="flex flex-col gap-6">
          <QuickStartCards />
          <TempoTargetsLinks />
          <PaceTablesLinks />
          <CityPagesLinks />
          <ul className="flex flex-col gap-1">
        {[
          { href: "/kalkulatory/trail", title: t("calc.trailHub.name"), lead: t("calc.trailHub.lead") },
          { href: "/kalkulatory/wyzwanie-4-tygodnie", title: t("calc.couchChallenge.title"), lead: t("calc.couchChallenge.lead") },
          { href: "/narzedzia", title: t("calc.index.toolsTitle"), lead: t("calc.index.toolsLead") },
          ...TOOLS.map((tool) => ({ href: `/narzedzia/${tool.slug}`, title: t(`calc.${tool.key}.title`), lead: t(`calc.${tool.key}.lead`) })),
        ].map((item) => (
          <li key={item.href} className="text-md text-ink">
            <Link href={item.href} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
              {item.title}
            </Link>
            : {item.lead}
          </li>
        ))}
          </ul>
        </div>
      </Disclosure>
      <CalcSuggestLink />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
