import type { Metadata } from "next";
import Link from "next/link";
import { MILE_PACE_REVERSE_SLUG, MILE_PACE_TABLE_SLUG, milePaceReverseRows, milePaceReverseTsv } from "@wydolni/core/pace-table";
import { formatDecimal } from "@wydolni/core/calculators";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { DataTable } from "@/components/ui/DataTable";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = `/tabela-tempa/${MILE_PACE_REVERSE_SLUG}`;

export function generateMetadata(): Metadata {
  const title = tc("calc.paceTable.mileReverse.title");
  const description = tc("calc.paceTable.mileReverse.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

const pillClass = "flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line";

/** Tabela min/milę → min/km, prędkość i czasy na 5 km, 10 km i półmaratonie; wszystkie liczby z `milePaceReverseRows` w core. */
export default function MileTablePage() {
  const rows = milePaceReverseRows();
  const title = tc("calc.paceTable.mileReverse.title");
  const faq = [1, 2, 3].map((n) => ({
    q: tc(`calc.paceTable.mileReverse.faq${n}q` as "calc.paceTable.mileReverse.faq1q"),
    a: tc(`calc.paceTable.mileReverse.faq${n}a` as "calc.paceTable.mileReverse.faq1a"),
  }));
  const links = [
    { href: `/tabela-tempa/${MILE_PACE_TABLE_SLUG}`, label: tc("calc.paceTable.mileReverse.linkForward") },
    { href: calcPath("milesKm"), label: tc("calc.paceTable.mileReverse.linkCalc") },
    { href: calcPath("speed"), label: tc("calc.paceTable.linkPace") },
    { href: "/tempo", label: tc("calc.paceTable.hubLink") },
  ];

  const crumbs = [

    { name: t("calc.common.home"), path: "/" },

    { name: tc("calc.paceTable.homeCrumb"), path: "/kalkulatory" },

    { name: tc("calc.paceTable.mileReverse.name"), path: PATH },

  ];

  const graph = [
    {
      "@type": "WebPage",
      name: title,
      description: tc("calc.paceTable.mileReverse.description"),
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

  const caption = tc("calc.paceTable.mileReverse.caption");
  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={title} lead={tc("calc.paceTable.mileReverse.lead")} />
      <FreeNote />
      <DataTable
        caption={caption}
        headers={[tc("calc.paceTable.mileReverse.colPerMile"), tc("calc.paceTable.mileReverse.colPerKm"), tc("calc.paceTable.mileReverse.colKmh"), tc("calc.paceTable.mileReverse.col5k"), tc("calc.paceTable.mileReverse.col10k"), tc("calc.paceTable.mileReverse.colHalf")]}
        rows={rows.map((r) => ({ key: r.paceSecPerMile, cells: [r.pacePerMile, r.pacePerKm, formatDecimal(r.speedKmh, 1), r.time5k, r.time10k, r.timeHalf] }))}
      />
      <div className="print:hidden">
        <CopyCodeButton
          code={milePaceReverseTsv([
            tc("calc.paceTable.mileReverse.colPerMile"),
            tc("calc.paceTable.mileReverse.colPerKm"),
            tc("calc.paceTable.mileReverse.colKmh"),
            tc("calc.paceTable.mileReverse.col5k"),
            tc("calc.paceTable.mileReverse.col10k"),
            tc("calc.paceTable.mileReverse.colHalf"),
          ])}
          label={tc("calc.paceTable.copy")}
          copied={tc("calc.paceTable.copied")}
          failed={tc("calc.paceTable.copyFailed")}
        />
      </div>
      <p className="max-w-prose text-xs text-muted">{tc("calc.paceTable.mileReverse.disclaimer")}</p>
      <section className="flex flex-col gap-3">
        <SectionTitle size="lg">{tc("calc.paceTable.mileReverse.faqTitle")}</SectionTitle>
        {faq.map((f) => (
          <div key={f.q}>
            <h3 className="text-md font-semibold text-ink">{f.q}</h3>
            <p className="max-w-prose text-md text-ink">{f.a}</p>
          </div>
        ))}
      </section>
      <section className="flex flex-col gap-2">
        <SectionTitle size="lg">{tc("calc.paceTable.linksTitle")}</SectionTitle>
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
