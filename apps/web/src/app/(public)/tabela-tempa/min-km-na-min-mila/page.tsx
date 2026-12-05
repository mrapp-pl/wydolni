import type { Metadata } from "next";
import Link from "next/link";
import { MILE_PACE_REVERSE_SLUG, MILE_PACE_TABLE_SLUG, milePaceRows, milePaceTsv } from "@wydolni/core/pace-table";
import { formatDecimal } from "@wydolni/core/calculators";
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

const PATH = `/tabela-tempa/${MILE_PACE_TABLE_SLUG}`;

export function generateMetadata(): Metadata {
  const title = tc("calc.paceTable.mileTable.title");
  const description = tc("calc.paceTable.mileTable.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

const pillClass = "flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line";

/** Tabela min/km → min/milę i prędkości; wszystkie liczby z `milePaceRows` w core. */
export default function MileTablePage() {
  const rows = milePaceRows();
  const title = tc("calc.paceTable.mileTable.title");
  const faq = [1, 2, 3].map((n) => ({
    q: tc(`calc.paceTable.mileTable.faq${n}q` as "calc.paceTable.mileTable.faq1q"),
    a: tc(`calc.paceTable.mileTable.faq${n}a` as "calc.paceTable.mileTable.faq1a"),
  }));
  const links = [
    { href: `/tabela-tempa/${MILE_PACE_REVERSE_SLUG}`, label: tc("calc.paceTable.mileTable.linkReverse") },
    { href: calcPath("milesKm"), label: tc("calc.paceTable.mileTable.linkCalc") },
    { href: calcPath("speed"), label: tc("calc.paceTable.linkPace") },
    { href: "/tempo", label: tc("calc.paceTable.hubLink") },
  ];

  const crumbs = [

    { name: t("calc.common.home"), path: "/" },

    { name: tc("calc.paceTable.homeCrumb"), path: "/kalkulatory" },

    { name: tc("calc.paceTable.mileTable.name"), path: PATH },

  ];

  const graph = [
    {
      "@type": "WebPage",
      name: title,
      description: tc("calc.paceTable.mileTable.description"),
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

  const caption = tc("calc.paceTable.mileTable.caption");
  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={title} lead={tc("calc.paceTable.mileTable.lead")} />
      <FreeNote />
      <Card>
        <ScrollRegion label={caption}>
          <table className="w-full text-md">
            <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.paceTable.mileTable.colPerKm")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.paceTable.mileTable.colPerMile")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.paceTable.mileTable.colKmh")}</th>
                <th scope="col" className="py-2 font-medium">{tc("calc.paceTable.mileTable.colMph")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.paceSecPerKm} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold tabular-nums text-ink">{r.pacePerKm}</th>
                  <td className="py-2 pr-3 tabular-nums text-ink">{r.pacePerMile}</td>
                  <td className="py-2 pr-3 tabular-nums text-ink">{formatDecimal(r.speedKmh, 1)}</td>
                  <td className="py-2 tabular-nums text-ink">{formatDecimal(r.speedMph, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </Card>
      <div className="print:hidden">
        <CopyCodeButton
          code={milePaceTsv([
            tc("calc.paceTable.mileTable.colPerKm"),
            tc("calc.paceTable.mileTable.colPerMile"),
            tc("calc.paceTable.mileTable.colKmh"),
            tc("calc.paceTable.mileTable.colMph"),
          ])}
          label={tc("calc.paceTable.copy")}
          copied={tc("calc.paceTable.copied")}
          failed={tc("calc.paceTable.copyFailed")}
        />
      </div>
      <p className="max-w-prose text-xs text-muted">{tc("calc.paceTable.mileTable.disclaimer")}</p>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("calc.paceTable.mileTable.faqTitle")}</h2>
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
    </>
  );
}
