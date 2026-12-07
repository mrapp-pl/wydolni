import type { Metadata } from "next";
import Link from "next/link";
import { itemListJsonLd } from "@wydolni/core";
import { RACE_TARGETS, TEMPO_HUB_DISTANCES, tempoHubRows, type TempoHubRow } from "@wydolni/core/race-targets";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { t } from "@wydolni/ui-tokens/i18n";
import { PaceTablesLinks } from "@/components/calc/CalcIndex";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { CardGrid, CardGridItem } from "@/components/ui/CardGrid";
import { ContentCard } from "@/components/ui/ContentCard";
import { formatDecimal } from "@wydolni/core/calculators";
import { Disclosure } from "@/components/ui/Disclosure";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { HubHeader } from "@/components/ui/HubHeader";
import { H2_CLASS, PAGE_STACK } from "@/components/ui/layout";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { SearchField } from "@/components/ui/SearchField";

const title = tc("calc.tempoHub.title");
const description = tc("calc.tempoHub.description");

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: absoluteUrl("/tempo") },
  openGraph: { title, description, url: absoluteUrl("/tempo"), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

const searchPlaceholder = tc("calc.tempoHub.searchPlaceholder");
const hub = (field: string) => `calc.tempoHub.${field}` as ContentKey;
const targetName = (slug: string) => tc(`calc.targets.items.${slug}.name` as ContentKey);

/** Rows shown before the nested "show all" disclosure; the marathon table alone has 64 rows. */
const VISIBLE_ROWS = 8;

function PaceTable({ name, rows }: { name: string; rows: readonly TempoHubRow[] }) {
  // Each row opts in to the in-page search with its distance, time and pace (e.g. "10 km 50:00 5:00").
  return (
    <ScrollRegion label={name}>
      <table className="w-full text-md">
        {/* Visually hidden: the surrounding disclosure already shows the same name. */}
        <caption className="sr-only">{name}</caption>
        <thead>
          <tr className="border-b border-line text-left text-sm text-muted">
            <th scope="col" className="py-2 pr-2 font-medium sm:pr-3">{tc("calc.tempoHub.colTarget")}</th>
            <th scope="col" className="py-2 pr-2 font-medium sm:pr-3">{tc("calc.tempoHub.colPace")}</th>
            <th scope="col" className="hidden py-2 pr-3 font-medium sm:table-cell">{tc("calc.tempoHub.colSpeed")}</th>
            <th scope="col" className="py-2 font-medium">{tc("calc.tempoHub.colPage")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.targetSeconds} data-search-text={`${name} ${r.time} ${r.pace}`} className="border-b border-line last:border-0">
              <th scope="row" className="py-2 pr-2 text-left sm:pr-3 font-semibold tabular-nums text-ink">{r.time}</th>
              <td className="py-2 pr-2 tabular-nums text-ink sm:pr-3">
                {r.pace} {tc("calc.tempoHub.paceUnit")}
              </td>
              {/* Hidden below 640 px so the "Details" link column is not clipped in the scroller (320 px); still in the HTML. */}
              <td className="hidden py-2 pr-3 tabular-nums text-ink sm:table-cell">{formatDecimal(r.speedKmh, 1)}</td>
              <td className="py-2">
                {r.slug ? (
                  <Link href={`/tempo/${r.slug}`} className="inline-flex min-h-11 items-center text-sm font-medium text-ink underline">
                    {tc("calc.tempoHub.details")}
                  </Link>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  );
}

export default function TempoHubPage() {
  const faq = [1, 2, 3, 4].map((n) => ({ q: tc(hub(`faq${n}q`)), a: tc(hub(`faq${n}a`)) }));
  const sections = TEMPO_HUB_DISTANCES.map((def) => ({
    def,
    name: tc(hub(`distances.${def.key}.name`)),
    lead: tc(hub(`distances.${def.key}.lead`)),
    rows: tempoHubRows(def),
  }));
  const calcLinks = [
    { href: calcPath("pace"), label: t("calc.tabs.pace") },
    { href: calcPath("predict"), label: t("calc.tabs.predict") },
    { href: calcPath("marathon"), label: t("calc.tabs.marathon") },
    { href: "/narzedzia/tabliczka-tempa", label: tc("calc.tempoHub.details") },
    { href: "/narzedzia/karta-startu", label: t("calc.startCard.title") },
  ];

  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: tc("calc.tempoHub.crumbParent"), path: "/kalkulatory" },
    { name: tc("calc.tempoHub.crumb"), path: "/tempo" },
  ];

  const graph = [
    {
      "@type": "WebPage",
      name: title,
      description,
      url: absoluteUrl("/tempo"),
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      dateModified: CONTENT_MODIFIED,
      publisher: publisherJsonLd(),
    },
    // Every goal page is listed (the list is the page's content), so the default cap is lifted.
    itemListJsonLd(
      RACE_TARGETS.map((r) => ({ name: targetName(r.slug), url: absoluteUrl(`/tempo/${r.slug}`) })),
      RACE_TARGETS.length,
    ),
    {
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
    breadcrumbJsonLd(crumbs),
  ];

  return (
    <div className={PAGE_STACK}>
      <Breadcrumbs crumbs={crumbs} label={tc("calc.tempoHub.crumbsLabel")} />
      <HubHeader
        title={title}
        lead={tc("calc.tempoHub.lead")}
        motif={2}
        search={
          <SearchField
            label={tc("calc.tempoHub.searchLabel")}
            containerId="tempo-tables"
            countTemplate={tc("calc.tempoHub.searchCount")}
            emptyText={tc("calc.tempoHub.searchEmpty")}
            placeholder={searchPlaceholder}
          />
        }
      />
      <div id="tempo-tables" className={PAGE_STACK}>
        {sections.map(({ def, name, lead, rows }, index) => (
          <Disclosure key={def.key} summary={name} defaultOpen={index === 0}>
            <p className="pb-3 text-sm text-muted">{lead}</p>
            <div data-search-section>
              <PaceTable name={name} rows={rows.slice(0, VISIBLE_ROWS)} />
            </div>
            {rows.length > VISIBLE_ROWS ? (
              <div className="mt-3" data-search-section>
                <Disclosure summary={t("calc.hub.showAll").replace("{n}", String(rows.length))}>
                  <PaceTable name={name} rows={rows.slice(VISIBLE_ROWS)} />
                </Disclosure>
              </div>
            ) : null}
          </Disclosure>
        ))}
      </div>
      <p className="max-w-prose text-xs text-muted">{tc("calc.tempoHub.disclaimer")}</p>
      <section aria-labelledby="tempo-next" className={PAGE_STACK}>
        <div className="flex flex-col gap-1">
          <h2 id="tempo-next" className={H2_CLASS}>
            {tc("calc.tempoHub.nextTitle")}
          </h2>
          <p className="text-sm text-muted">{tc("calc.tempoHub.nextLead")}</p>
        </div>
        <CardGrid aria-label={tc("calc.tempoHub.linksTitle")}>
          {calcLinks.slice(0, 3).map((l) => (
            <CardGridItem key={l.href}>
              <ContentCard href={l.href} title={l.label} variant="row" />
            </CardGridItem>
          ))}
        </CardGrid>
        <ul className="flex flex-wrap gap-2">
          {calcLinks.slice(3).map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="tempo-goals" className="flex flex-col gap-3">
        <h2 id="tempo-goals" className={H2_CLASS}>
          {tc("calc.tempoHub.cardsTitle")}
        </h2>
        <Disclosure summary={tc("calc.tempoHub.cardsToggle")}>
          <p className="pb-3 text-sm text-muted">{tc("calc.tempoHub.cardsLead")}</p>
          <ul className="flex flex-wrap gap-2">
            {RACE_TARGETS.map((r) => (
              <li key={r.slug}>
                <Link href={`/tempo/${r.slug}`} className="flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line">
                  {targetName(r.slug)}
                </Link>
              </li>
            ))}
          </ul>
        </Disclosure>
      </section>
      <PaceTablesLinks collapsed />
      <section aria-labelledby="tempo-faq" className="flex flex-col gap-3">
        <h2 id="tempo-faq" className={H2_CLASS}>
          {tc("calc.tempoHub.faqTitle")}
        </h2>
        {/* One closed row instead of four; the answers stay in the HTML (and in the FAQPage JSON-LD). */}
        <Disclosure summary={tc("calc.tempoHub.faqToggle")}>
          <div className="flex flex-col gap-3">
            {faq.map((f) => (
              <Disclosure key={f.q} summary={f.q}>
                <p className="max-w-prose">{f.a}</p>
              </Disclosure>
            ))}
          </div>
        </Disclosure>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </div>
  );
}
