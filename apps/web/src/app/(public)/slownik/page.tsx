import type { Metadata } from "next";
import { itemListJsonLd } from "@wydolni/core";
import { GLOSSARY, glossarySlug } from "@wydolni/core/glossary";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, pageMetadata } from "@/components/calc/seo";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { GLOSSARY_SUGGEST_URL } from "@/lib/feedback-links";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { GlossaryList } from "@/components/site/GlossaryList";
import { FreeNote } from "@/components/site/FreeNote";

const PATH = "/slownik";
const TITLE = t("calc.glossary.title");
const DESCRIPTION = t("calc.glossary.description");

export const metadata: Metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: PATH });

export default function GlossaryPage() {
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("calc.glossary.name"), path: PATH },
  ];
  const graph = [
    {
      "@type": "DefinedTermSet",
      name: t("calc.glossary.name"),
      url: absoluteUrl(PATH),
      inLanguage: "pl-PL",
      hasDefinedTerm: GLOSSARY.map((g) => ({
        "@type": "DefinedTerm",
        name: g.term,
        description: g.definition,
        url: absoluteUrl(`${PATH}/${glossarySlug(g.term)}`),
        inDefinedTermSet: absoluteUrl(PATH),
      })),
    },
    itemListJsonLd(GLOSSARY.map((g) => ({ name: g.term, url: absoluteUrl(`${PATH}/${glossarySlug(g.term)}`) }))),
    breadcrumbJsonLd(crumbs),
  ];

  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("calc.common.crumbsLabel")} />
      <PageHeader title={t("calc.glossary.name")} lead={t("calc.glossary.lead")} />
      <FreeNote />
      <GlossaryList
        terms={GLOSSARY}
        labels={{
          filter: t("calc.glossary.filterLabel"),
          empty: t("calc.glossary.filterEmpty"),
          jump: t("calc.glossary.jump"),
          open: t("calc.glossary.open"),
          openTerm: t("calc.glossary.openTerm"),
          alsoKnownAs: t("calc.glossary.alsoKnownAs"),
          count: {
            one: tp("calc.glossary.filterCount", 1, { count: "{count}" }),
            few: tp("calc.glossary.filterCount", 2, { count: "{count}" }),
            many: tp("calc.glossary.filterCount", 5, { count: "{count}" }),
            other: tp("calc.glossary.filterCount", 1.5, { count: "{count}" }),
          },
        }}
      />
      <section aria-labelledby="glossary-suggest" className="flex max-w-prose flex-col gap-1 print:hidden">
        <h2 id="glossary-suggest" className="text-md font-semibold text-ink">{t("calc.glossary.suggestTitle")}</h2>
        <p className="text-sm text-muted">{t("calc.glossary.suggestLead")}</p>
        <ExternalLink href={GLOSSARY_SUGGEST_URL} className="inline-flex min-h-11 items-center text-md font-semibold text-accent underline">
          {t("calc.glossary.suggestLink")}
        </ExternalLink>
      </section>
      <p className="max-w-prose text-sm text-muted">{t("calc.glossary.disclaimer")}</p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
