import type { Metadata } from "next";
import Link from "next/link";
import { tableToTsv, walkingPaceTable } from "@wydolni/core/pace-table";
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

export const WALKING_PATH = "/tabela-tempa/tempo-marszu";
const url = absoluteUrl(WALKING_PATH);
const title = tc("calc.paceTable.walking.title");
const description = tc("calc.paceTable.walking.description");

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

export default function Page() {
  const k = (field: string) => tc(`calc.paceTable.walking.${field}` as Parameters<typeof tc>[0]);
  const rows = walkingPaceTable();
  const faq = [1, 2, 3].map((n) => ({ q: k(`faq${n}q`), a: k(`faq${n}a`) }));
  const links = [
    { href: calcPath("speed"), label: k("linkSpeed") },
    { href: calcPath("stepsDistance"), label: k("linkStepsCalc") },
    { href: "/narzedzia/marszobieg", label: k("linkRunWalk") },
    { href: "/tempo", label: tc("calc.paceTable.hubLink") },
  ];
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: tc("calc.paceTable.homeCrumb"), path: "/kalkulatory" },
    { name: k("name"), path: WALKING_PATH },
  ];
  const graph = [
    {
      "@type": "WebPage",
      name: title,
      description,
      url,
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

  return (
    <div className="print-content flex flex-col gap-6">
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={title} lead={k("lead")} />
      <FreeNote />
      <DataTable
        caption={k("caption")}
        headers={[tc("calc.paceTable.colPace"), k("colSpeed"), k("col5k"), k("col10k"), k("colSteps")]}
        rows={rows.map((r) => ({ key: r.paceSecPerKm, cells: [r.pace, r.speedKmh.toLocaleString("pl-PL", { minimumFractionDigits: 1 }), r.time5k, r.time10k, r.time10kSteps] }))}
      />
      <div className="print:hidden">
        <CopyCodeButton
          code={tableToTsv(
            [tc("calc.paceTable.colPace"), k("colSpeed"), k("col5k"), k("col10k"), k("colSteps")],
            rows.map((r) => [r.pace, r.speedKmh.toLocaleString("pl-PL", { minimumFractionDigits: 1 }), r.time5k, r.time10k, r.time10kSteps]),
          )}
          label={tc("calc.paceTable.copy")}
          copied={tc("calc.paceTable.copied")}
          failed={tc("calc.paceTable.copyFailed")}
        />
      </div>
      <p className="max-w-prose text-xs text-muted">{k("disclaimer")}</p>
      <section className="flex flex-col gap-3">
        <SectionTitle size="lg">{k("faqTitle")}</SectionTitle>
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
              <Link href={l.href} className="flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </div>
  );
}
