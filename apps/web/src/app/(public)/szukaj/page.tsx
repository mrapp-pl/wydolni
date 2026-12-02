import type { Metadata } from "next";
import { GLOSSARY } from "@wydolni/core/glossary";
import type { SearchEntry } from "@wydolni/core/site-search";
import { t } from "@wydolni/ui-tokens/i18n";
import { CALCULATORS } from "@/components/calc/registry";
import { PageHeader } from "@/components/ui/PageHeader";
import { SiteSearch } from "@/components/site/SiteSearch";
import { TOOLS } from "@/lib/tools";
import { GUIDES } from "../poradniki/page";

// Search results depend on the visitor's query, so the page stays out of the index (and out of the sitemap).
export const metadata: Metadata = {
  title: t("site.search.title"),
  robots: { index: false, follow: true },
};

/** Index built from the existing registries; nothing to maintain by hand. */
export function buildSearchEntries(): SearchEntry[] {
  return [
    ...CALCULATORS.map((c): SearchEntry => ({
      kind: "calculator",
      href: `/kalkulatory/${c.slug}`,
      title: t(`calc.calculators.${c.id}.title`),
      description: t(`calc.calculators.${c.id}.description`),
    })),
    ...TOOLS.map((tool): SearchEntry => ({
      kind: "tool",
      href: `/narzedzia/${tool.slug}`,
      title: t(`calc.${tool.key}.title`),
      description: t(`calc.${tool.key}.lead`),
    })),
    ...GUIDES.map((g): SearchEntry => ({ kind: "guide", href: `/poradniki/${g.slug}`, title: g.title, description: g.description })),
    ...GLOSSARY.map((g): SearchEntry => ({ kind: "term", href: "/slownik", title: g.term, description: g.definition })),
  ];
}

export default function SearchPage() {
  return (
    <>
      <PageHeader title={t("site.search.title")} lead={t("site.search.lead")} />
      <SiteSearch entries={buildSearchEntries()} />
    </>
  );
}
