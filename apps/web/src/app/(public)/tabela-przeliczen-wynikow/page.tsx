import type { Metadata } from "next";
import Link from "next/link";
import { CONVERSION_TABLE_5K_SECONDS, CONVERSION_TABLE_HM_SECONDS, riegelConversionTable } from "@wydolni/core/calculators";
import { DISTANCE_KM } from "@wydolni/core/paces";
import { CONTENT_UPDATED_AT } from "@wydolni/core/sitemap";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { OG_IMAGE, absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd } from "@/components/calc/seo";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/tabela-przeliczen-wynikow";
const TITLE = t("calc.conversion.title");
const DESCRIPTION = t("calc.conversion.description");

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), locale: "pl_PL", type: "article", images: [OG_IMAGE] },
};

const FAQ = [
  { q: t("calc.conversion.faq.q1"), a: t("calc.conversion.faq.a1") },
  { q: t("calc.conversion.faq.q2"), a: t("calc.conversion.faq.a2") },
  { q: t("calc.conversion.faq.q3"), a: t("calc.conversion.faq.a3") },
];

export default function ConversionTablePage() {
  const targets = [
    { km: 10, label: t("calc.conversion.d10k") },
    { km: DISTANCE_KM.hm, label: t("calc.conversion.dHm") },
    { km: DISTANCE_KM.marathon, label: t("calc.conversion.dMarathon") },
  ];
  const rows = riegelConversionTable(5, CONVERSION_TABLE_5K_SECONDS, targets.map((x) => x.km));

  const hmRows = riegelConversionTable(DISTANCE_KM.hm, CONVERSION_TABLE_HM_SECONDS, [DISTANCE_KM.marathon]);

  const crumbs = [

    { name: t("calc.common.home"), path: "/" },

    { name: t("calc.index.title"), path: "/kalkulatory" },

    { name: t("calc.conversion.name"), path: PATH },

  ];

  const graph = [
    {
      "@type": "Article",
      headline: TITLE,
      description: DESCRIPTION,
      url: absoluteUrl(PATH),
      inLanguage: "pl-PL",
      dateModified: CONTENT_UPDATED_AT,
      isAccessibleForFree: true,
      publisher: publisherJsonLd(),
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
    breadcrumbJsonLd(crumbs),
  ];

  return (
    <div className="print-content flex flex-col gap-6">
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={t("calc.conversion.name")} lead={t("calc.conversion.lead")} />
      <Card>
        <ResultTable
          caption={t("calc.conversion.tableCaption")}
          columns={[
            { label: t("calc.conversion.colFrom"), numeric: true },
            ...targets.map((x) => ({ label: x.label, numeric: true })),
          ]}
          rows={rows.map((r) => [
            formatDuration(r.fromSeconds),
            ...r.targets.map((x) => formatDuration(Math.round(x.seconds))),
          ])}
        />
      </Card>
      <Card>
        <SectionTitle size="lg">{t("calc.conversion.hmTitle")}</SectionTitle>
        <p className="mt-1 max-w-prose text-md text-muted">{t("calc.conversion.hmLead")}</p>
        <ResultTable
          caption={t("calc.conversion.hmCaption")}
          columns={[
            { label: t("calc.conversion.colHm"), numeric: true },
            { label: t("calc.conversion.dMarathon"), numeric: true },
          ]}
          rows={hmRows.map((r) => [formatDuration(r.fromSeconds), ...r.targets.map((x) => formatDuration(Math.round(x.seconds)))])}
        />
        <Link href="/kalkulatory/prognoza-maratonu" className="mt-2 inline-flex min-h-11 items-center font-semibold text-accent underline">
          {t("calc.conversion.hmCtaLink")}
        </Link>
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <SectionTitle size="lg">{t("calc.conversion.formulaTitle")}</SectionTitle>
        <p className="text-md text-ink">{t("calc.conversion.formulaBody")}</p>
        <h2 className="mt-2 text-lg font-semibold text-ink">{t("calc.conversion.limitsTitle")}</h2>
        <p className="text-md text-ink">{t("calc.conversion.limitsBody")}</p>
      </section>
      <Card>
        <SectionTitle size="lg">{t("calc.conversion.ctaTitle")}</SectionTitle>
        <p className="mt-1 text-md text-muted">{t("calc.conversion.ctaBody")}</p>
        <Link href="/kalkulatory/prognoza-wyniku" className="mt-2 inline-flex min-h-11 items-center font-semibold text-accent underline">
          {t("calc.conversion.ctaLink")}
        </Link>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        {FAQ.map((f) => (
          <div key={f.q}>
            <h3 className="text-md font-semibold text-ink">{f.q}</h3>
            <p className="text-md text-ink">{f.a}</p>
          </div>
        ))}
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </div>
  );
}
