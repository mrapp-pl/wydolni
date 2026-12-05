import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { CATALOG } from "@wydolni/core/catalog";
import { localDay } from "@wydolni/core/local-day";
import { planText } from "@/lib/plan-text";
import { GLOSSARY, glossarySlug } from "@wydolni/core/glossary";
import { PUBLISHED_PLAN_SLUGS } from "@wydolni/core/plan-page";
import { raceSearchEntries } from "@wydolni/core/race-search";
import type { SearchEntry } from "@wydolni/core/site-search";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { CALCULATORS } from "@/components/calc/registry";
import { PageHeader } from "@/components/ui/PageHeader";
import { SiteSearch } from "@/components/site/SiteSearch";
import { unitPath } from "@/components/calc/catalog";
import { readCityPages } from "@/lib/city-catalog-files";
import { readRaceCatalog } from "@/lib/race-catalog-files";
import { TOOLS } from "@/lib/tools";
import { GUIDES } from "../poradniki/page";

// Search results depend on the visitor's query, so the page stays out of the index (and out of the sitemap).
export const metadata: Metadata = {
  title: t("site.search.title"),
  robots: { index: false, follow: true },
};

/** Upcoming races for the index, computed once per few hours (the day is Europe/Warsaw), not on every request. */
async function loadRaceEntries(): Promise<SearchEntry[]> {
  "use cache";
  cacheLife("hours");
  return raceSearchEntries(readRaceCatalog(), localDay());
}

/** Index built from the existing registries; nothing to maintain by hand. */
export function buildSearchEntries(raceEntries: readonly SearchEntry[] = []): SearchEntry[] {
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
    ...GLOSSARY.map((g): SearchEntry => ({ kind: "term", href: `/slownik/${glossarySlug(g.term)}`, title: g.term, description: g.definition })),
    ...PUBLISHED_PLAN_SLUGS.map((slug): SearchEntry => ({
      kind: "plan",
      href: `/plany/${slug}`,
      title: planText(slug, "title"),
      description: planText(slug, "description"),
    })),
    ...readCityPages().map((c): SearchEntry => ({
      kind: "city",
      href: `/bieganie/${c.slug}`,
      title: t("bieganie.title", { locative: c.locative }),
      description: c.intro,
    })),
    ...raceEntries,
    ...CATALOG.map((u): SearchEntry => ({ kind: "unit", href: unitPath(u.code), title: `${u.code} · ${u.name}`, description: u.description })),
  ];
}

/** Hand-picked entry points shown when the query is empty or has no hits (only those that exist in the index). */
export const POPULAR_HREFS = [
  "/kalkulatory/tempo-czas-dystans",
  "/kalkulatory/prognoza-wyniku",
  "/kalkulatory/prognoza-maratonu",
  "/narzedzia/tabliczka-tempa",
  "/plany/10-km",
] as const;

export function pickPopular(entries: readonly SearchEntry[]): SearchEntry[] {
  return POPULAR_HREFS.flatMap((href) => entries.filter((e) => e.href === href));
}

export default async function SearchPage() {
  const entries = buildSearchEntries(await loadRaceEntries());
  return (
    <>
      <PageHeader title={t("site.search.title")} lead={t("site.search.lead")} />
      <SiteSearch
        entries={entries}
        popular={pickPopular(entries)}
        labels={{
          label: t("site.search.label"),
          empty: t("site.search.empty"),
          popular: t("site.search.popular"),
          truncated: t("site.search.truncated"),
          report: t("site.search.report"),
          reportTitle: t("site.search.reportTitle"),
          reportProblem: t("site.search.reportProblem"),
          newTab: t("common.newTab"),
          count: {
            one: tp("site.search.count", 1, { count: "{count}" }),
            few: tp("site.search.count", 2, { count: "{count}" }),
            many: tp("site.search.count", 5, { count: "{count}" }),
            other: tp("site.search.count", 1.5, { count: "{count}" }),
          },
          kinds: {
            calculator: t("site.search.kindCalculator"),
            tool: t("site.search.kindTool"),
            guide: t("site.search.kindGuide"),
            term: t("site.search.kindTerm"),
            plan: t("site.search.kindPlan"),
            city: t("site.search.kindCity"),
            race: t("site.search.kindRace"),
            unit: t("site.search.kindUnit"),
          },
        }}
      />
    </>
  );
}
