import type { Metadata } from "next";
import Link from "next/link";
import { REP_TIME_DISTANCES_M, REP_TIME_TABLE_SLUG, repTimeTable, repTimeTsv } from "@wydolni/core/track-splits";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

const PATH = `/tabela-tempa/${REP_TIME_TABLE_SLUG}`;

export function generateMetadata(): Metadata {
  const title = tc("calc.paceTable.repTable.title");
  const description = tc("calc.paceTable.repTable.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

const pillClass = "flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line";

const COLUMN_KEYS = {
  200: "calc.paceTable.repTable.col200",
  400: "calc.paceTable.repTable.col400",
  800: "calc.paceTable.repTable.col800",
  1000: "calc.paceTable.repTable.col1000",
  1200: "calc.paceTable.repTable.col1200",
} as const satisfies Record<(typeof REP_TIME_DISTANCES_M)[number], string>;

/** Tabela tempo → czasy odcinków 200–1200 m; wszystkie liczby z `repTimeTable` w core. */
export default function RepTimeTablePage() {
  const rows = repTimeTable();
  const title = tc("calc.paceTable.repTable.title");
  const headers = [tc("calc.paceTable.repTable.colPace"), ...REP_TIME_DISTANCES_M.map((m) => tc(COLUMN_KEYS[m]))];
  const faq = [1, 2, 3].map((n) => ({
    q: tc(`calc.paceTable.repTable.faq${n}q` as "calc.paceTable.repTable.faq1q"),
    a: tc(`calc.paceTable.repTable.faq${n}a` as "calc.paceTable.repTable.faq1a"),
  }));
  const links = [
    { href: calcPath("trackSplits"), label: tc("calc.paceTable.repTable.linkTrackSplits") },
    { href: calcPath("trackLaps"), label: tc("calc.paceTable.repTable.linkTrackLaps") },
    { href: calcPath("pace"), label: tc("calc.paceTable.linkPace") },
    { href: "/tabela-tempa", label: tc("calc.paceTable.homeCrumb") },
  ];

  const crumbs = [

    { name: t("calc.common.home"), path: "/" },

    { name: tc("calc.paceTable.homeCrumb"), path: "/tabela-tempa" },

    { name: tc("calc.paceTable.repTable.name"), path: PATH },

  ];

  const graph = [
    {
      "@type": "WebPage",
      name: title,
      description: tc("calc.paceTable.repTable.description"),
      url: absoluteUrl(PATH),
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      dateModified: CONTENT_MODIFIED,
      publisher: publisherJsonLd(),
    },
    {
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
    breadcrumbJsonLd(crumbs),
  ];

  const caption = tc("calc.paceTable.repTable.caption");
  return (
    <div className="print-content flex flex-col gap-6">
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={title} lead={tc("calc.paceTable.repTable.lead")} />
      <FreeNote />
      <Card>
        <ScrollRegion label={caption}>
          <table className="w-full text-md">
            <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                {headers.map((h, i) => (
                  <th key={h} scope="col" className={`py-2 font-medium ${i < headers.length - 1 ? "pr-3" : ""}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.paceSecPerKm} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold tabular-nums text-ink">{r.pace}</th>
                  {r.times.map((time, i) => (
                    <td key={REP_TIME_DISTANCES_M[i]} className={`py-2 tabular-nums text-ink ${i < r.times.length - 1 ? "pr-3" : ""}`}>{time}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </Card>
      <div className="print:hidden">
        <CopyCodeButton
          code={repTimeTsv(headers)}
          label={tc("calc.paceTable.copy")}
          copied={tc("calc.paceTable.copied")}
          failed={tc("calc.paceTable.copyFailed")}
        />
      </div>
      <p className="max-w-prose text-xs text-muted">{tc("calc.paceTable.repTable.disclaimer")}</p>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("calc.paceTable.repTable.faqTitle")}</h2>
        {faq.map((f) => (
          <div key={f.q}>
            <h3 className="text-md font-semibold text-ink">{f.q}</h3>
            <p className="max-w-prose text-md text-ink">{f.a}</p>
          </div>
        ))}
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("calc.paceTable.linksTitle")}</h2>
        <ul className="flex flex-wrap gap-2">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className={pillClass}>{l.label}</Link>
            </li>
          ))}
        </ul>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </div>
  );
}
