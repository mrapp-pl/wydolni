import type { Metadata } from "next";
import Link from "next/link";
import { RACE_TARGETS, TEMPO_HUB_DISTANCES, tempoHubRows } from "@wydolni/core/race-targets";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { t } from "@wydolni/ui-tokens/i18n";
import { PaceTablesLinks } from "@/components/calc/CalcIndex";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { Disclosure } from "@/components/ui/Disclosure";
import { PageHeader } from "@/components/ui/PageHeader";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

const title = tc("calc.tempoHub.title");
const description = tc("calc.tempoHub.description");

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: absoluteUrl("/tempo") },
  openGraph: { title, description, url: absoluteUrl("/tempo"), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

const hub = (field: string) => `calc.tempoHub.${field}` as ContentKey;
const targetName = (slug: string) => tc(`calc.targets.items.${slug}.name` as ContentKey);

export default function TempoHubPage() {
  const faq = [1, 2, 3, 4].map((n) => ({ q: tc(hub(`faq${n}q`)), a: tc(hub(`faq${n}a`)) }));
  const sections = TEMPO_HUB_DISTANCES.map((def) => ({
    def,
    name: tc(hub(`distances.${def.key}.name`)),
    rows: tempoHubRows(def),
  }));
  const calcLinks = [
    { href: calcPath("pace"), label: t("calc.tabs.pace") },
    { href: calcPath("predict"), label: t("calc.tabs.predict") },
    { href: calcPath("marathon"), label: t("calc.tabs.marathon") },
    { href: "/narzedzia/tabliczka-tempa", label: tc("calc.tempoHub.details") },
    { href: "/narzedzia/karta-startu", label: t("calc.startCard.title") },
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
    {
      "@type": "ItemList",
      itemListElement: RACE_TARGETS.map((r, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: targetName(r.slug),
        url: absoluteUrl(`/tempo/${r.slug}`),
      })),
    },
    {
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: tc("calc.tempoHub.crumb"), path: "/tempo" },
    ]),
  ];

  return (
    <>
      <PageHeader title={title} lead={tc("calc.tempoHub.lead")} />
      {sections.map(({ def, name, rows }, index) => (
        <Disclosure key={def.key} summary={name} defaultOpen={index === 0}>
          <ScrollRegion label={name}>
            <table className="w-full text-md">
              <caption className="pb-2 text-left text-sm font-semibold text-ink">{name}</caption>
              <thead>
                <tr className="border-b border-line text-left text-sm text-muted">
                  <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.tempoHub.colTarget")}</th>
                  <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.tempoHub.colPace")}</th>
                  <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.tempoHub.colSpeed")}</th>
                  <th scope="col" className="py-2 font-medium">{tc("calc.tempoHub.colPage")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.targetSeconds} className="border-b border-line last:border-0">
                    <th scope="row" className="py-2 pr-3 text-left font-semibold tabular-nums text-ink">{r.time}</th>
                    <td className="py-2 pr-3 tabular-nums text-ink">
                      {r.pace} {tc("calc.tempoHub.paceUnit")}
                    </td>
                    <td className="py-2 pr-3 tabular-nums text-ink">{String(r.speedKmh).replace(".", ",")}</td>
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
        </Disclosure>
      ))}
      <p className="max-w-prose text-xs text-muted">{tc("calc.tempoHub.disclaimer")}</p>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("calc.tempoHub.cardsTitle")}</h2>
        <p className="text-sm text-muted">{tc("calc.tempoHub.cardsLead")}</p>
        <ul className="flex flex-wrap gap-2">
          {RACE_TARGETS.map((r) => (
            <li key={r.slug}>
              <Link href={`/tempo/${r.slug}`} className="flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line">
                {targetName(r.slug)}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <PaceTablesLinks />
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("calc.tempoHub.faqTitle")}</h2>
        {faq.map((f) => (
          <div key={f.q}>
            <h3 className="text-md font-semibold text-ink">{f.q}</h3>
            <p className="max-w-prose text-md text-ink">{f.a}</p>
          </div>
        ))}
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("calc.tempoHub.linksTitle")}</h2>
        <ul className="flex flex-wrap gap-2">
          {calcLinks.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
