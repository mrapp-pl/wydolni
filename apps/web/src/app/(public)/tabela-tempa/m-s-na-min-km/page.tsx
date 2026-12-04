import type { Metadata } from "next";
import Link from "next/link";
import { msPaceTable } from "@wydolni/core/calculators";
import { tableToTsv } from "@wydolni/core/pace-table";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { calcPath } from "@/components/calc/registry";
import { faqJsonLd } from "@/components/calc/faq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

const PATH = "/tabela-tempa/m-s-na-min-km";
const FROM_MS = 2;
const TO_MS = 7;
const STEP_MS = 0.1;

export const metadata: Metadata = {
  title: tc("calc.paceTable.msTable.title"),
  description: tc("calc.paceTable.msTable.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("calc.paceTable.msTable.title"),
    description: tc("calc.paceTable.msTable.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "website",
    images: [OG_IMAGE],
  },
};

const pillClass = "flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line";

export default function MsToPacePage() {
  const rows = msPaceTable(FROM_MS, TO_MS, STEP_MS).map((r) => ({
    ms: r.ms.toFixed(1).replace(".", ","),
    pace: formatPace(r.paceSecPerKm),
    kmh: r.kmh.toFixed(1).replace(".", ","),
    t5k: formatDuration(r.time5kSec),
    t10k: formatDuration(r.time10kSec),
  }));
  const title = tc("calc.paceTable.msTable.title");
  const faq = ([1, 2, 3] as const).map((n) => ({
    q: tc(`calc.paceTable.msTable.faq${n}q`),
    a: tc(`calc.paceTable.msTable.faq${n}a`),
  }));
  const links = [
    { href: calcPath("speed"), label: tc("calc.paceTable.msTable.linkSpeed") },
    { href: "/tabela-tempa/km-h-na-min-km", label: tc("calc.paceTable.msTable.linkKmh") },
    { href: calcPath("pace"), label: tc("calc.paceTable.linkPace") },
    { href: "/poradniki/jak-czytac-tempo", label: tc("calc.paceTable.msTable.linkGuide") },
    { href: "/tempo", label: tc("calc.paceTable.hubLink") },
  ];
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: tc("calc.paceTable.homeCrumb"), path: "/kalkulatory" },
    { name: tc("calc.paceTable.msTable.name"), path: PATH },
  ];
  const graph = [
    {
      "@type": "WebPage",
      name: title,
      description: tc("calc.paceTable.msTable.description"),
      url: absoluteUrl(PATH),
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      dateModified: CONTENT_MODIFIED,
      publisher: publisherJsonLd(),
    },
    {
      "@type": "ItemList",
      name: tc("calc.paceTable.msTable.caption"),
      numberOfItems: rows.length,
      itemListElement: rows.map((r, i) => ({ "@type": "ListItem", position: i + 1, name: `${r.ms} m/s → ${r.pace} min/km (${r.kmh} km/h)` })),
    },
    faqJsonLd(faq),
    breadcrumbJsonLd(crumbs),
  ];

  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={title} lead={tc("calc.paceTable.msTable.lead")} />
      <FreeNote />
      <Card>
        <ScrollRegion label={tc("calc.paceTable.msTable.caption")}>
          <table className="w-full text-md">
            <caption className="pb-2 text-left text-sm font-semibold text-ink">{tc("calc.paceTable.msTable.caption")}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.paceTable.msTable.colSpeed")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.paceTable.msTable.colPace")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.paceTable.msTable.colKmh")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.paceTable.msTable.col5k")}</th>
                <th scope="col" className="py-2 font-medium">{tc("calc.paceTable.msTable.col10k")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.ms} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold tabular-nums text-ink">{r.ms}</th>
                  <td className="py-2 pr-3 tabular-nums text-ink">{r.pace}</td>
                  <td className="py-2 pr-3 tabular-nums text-ink">{r.kmh}</td>
                  <td className="py-2 pr-3 tabular-nums text-ink">{r.t5k}</td>
                  <td className="py-2 tabular-nums text-ink">{r.t10k}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </Card>
      <div className="print:hidden">
        <CopyCodeButton
          code={tableToTsv(
            [tc("calc.paceTable.msTable.colSpeed"), tc("calc.paceTable.msTable.colPace"), tc("calc.paceTable.msTable.colKmh"), tc("calc.paceTable.msTable.col5k"), tc("calc.paceTable.msTable.col10k")],
            rows.map((r) => [r.ms, r.pace, r.kmh, r.t5k, r.t10k]),
          )}
          label={tc("calc.paceTable.copy")}
          copied={tc("calc.paceTable.copied")}
          failed={tc("calc.paceTable.copyFailed")}
        />
      </div>
      <p className="max-w-prose text-xs text-muted">{tc("calc.paceTable.msTable.disclaimer")}</p>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("calc.paceTable.msTable.faqTitle")}</h2>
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
