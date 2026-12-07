import type { Metadata } from "next";
import Link from "next/link";
import { relatedForDistanceKm } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { notFound } from "next/navigation";
import { DISTANCE_IN_TIME_MINUTES, PACE_TABLE_DISTANCES, distanceInTimeSlug, paceTableTsv, paceTableBySlug, paceTableRows, ULTRA_SPLIT_PACES_SEC, ultraSplitRows } from "@wydolni/core/pace-table";
import { formatPace } from "@wydolni/core/time";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { t } from "@wydolni/ui-tokens/i18n";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, CONTENT_MODIFIED } from "@/components/calc/seo";
import { PaceFinder } from "@/components/calc/PaceFinder";
import { paceRowId } from "@/components/calc/pace-row-id";
import { PaceTablePrintSheet } from "@/components/calc/PaceTablePrintSheet";
import { Card } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { PrintButton } from "@/components/ui/PrintButton";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { PRERENDERED, prerenderSubset } from "@/lib/prerender";
import { SectionTitle } from "@/components/ui/SectionTitle";

// Zamknięta lista adresów: nieznany adres → HTTP 404 z `noindex`.
// Przy budowie tylko wybrane adresy (lib/prerender.ts); pozostałe renderują się przy pierwszym wejściu i trafiają do pamięci ISR.
export const instant = false;
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return prerenderSubset(PACE_TABLE_DISTANCES.map((d) => d.slug), PRERENDERED.tabelaTempa).map((dystans) => ({ dystans }));
}

const key = (slug: string, field: string) => `calc.paceTable.items.${slug}.${field}` as ContentKey;

export async function generateMetadata({ params }: PageProps<"/tabela-tempa/[dystans]">): Promise<Metadata> {
  const def = paceTableBySlug((await params).dystans);
  if (!def) return { title: t("site.notFound.title"), robots: { index: false } };
  const title = tc(key(def.slug, "title"));
  const description = tc(key(def.slug, "description"));
  const url = absoluteUrl(`/tabela-tempa/${def.slug}`);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website" }, // image: from this segment's opengraph-image.tsx
  };
}

export default async function PaceTablePage({ params }: PageProps<"/tabela-tempa/[dystans]">) {
  const def = paceTableBySlug((await params).dystans);
  if (!def) notFound();
  const rows = paceTableRows(def);
  const title = tc(key(def.slug, "title"));
  const name = tc(key(def.slug, "name"));
  const path = `/tabela-tempa/${def.slug}`;
  const links = [
    { href: calcPath("pace"), label: tc("calc.paceTable.linkPace") },
    { href: calcPath("predict"), label: tc("calc.paceTable.linkPredict") },
    { href: calcPath("shortPace"), label: tc("calc.paceTable.linkShort") },
    { href: calcPath("cooper"), label: tc("calc.paceTable.linkCooper") },
    { href: "/tempo/polmaraton-2-00", label: tc("calc.paceTable.linkTargets") },
    ...DISTANCE_IN_TIME_MINUTES.map((m) => ({
      href: `/tabela-tempa/${distanceInTimeSlug(m)}`,
      label: tc("calc.paceTable.distanceInTime.linkTimeName", { minutes: m }),
    })),
    { href: "/tabela-tempa/tempo-marszu", label: tc("calc.paceTable.walking.name") },
    { href: "/tabela-tempa/ile-krokow", label: tc("calc.paceTable.stepsTable.name") },
    { href: "/tempo", label: tc("calc.paceTable.hubLink") },
    ...(def.ultra
      ? [
          { href: "/slownik/ultramaraton", label: tc("calc.paceTable.ultra.linkGlossary") },
          { href: calcPath("cutoff"), label: tc("calc.paceTable.ultra.linkCutoff") },
        ]
      : []),
  ];
  const splits = ultraSplitRows(def);
  const kmLabel = (km: number) => tc("calc.paceTable.ultra.kmUnit", { km: km.toFixed(1).replace(".", ",") });

  const crumbs = [

    { name: t("calc.common.home"), path: "/" },

    { name: tc("calc.paceTable.homeCrumb"), path: "/tabela-tempa" },

    { name, path },

  ];

  const graph = [
    {
      "@type": "WebPage",
      name: title,
      description: tc(key(def.slug, "description")),
      url: absoluteUrl(path),
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      dateModified: CONTENT_MODIFIED,
      publisher: publisherJsonLd(),
    },
    {
      "@type": "ItemList",
      name: tc("calc.paceTable.caption"),
      numberOfItems: rows.length,
      itemListElement: rows.map((r, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: `${r.pace} /km → ${r.time}`,
      })),
    },
    breadcrumbJsonLd(crumbs),
  ];

  return (
    <div className="print-content flex flex-col gap-6">
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={title} lead={tc(key(def.slug, "lead"))} />
      <FreeNote />
      <Card>
        <PaceFinder
          rows={rows.map((r) => ({ paceSecPerKm: r.paceSecPerKm, pace: r.pace, time: r.time }))}
          labels={{
            label: tc("calc.paceTable.finderLabel"),
            placeholder: tc("calc.paceTable.finderPlaceholder"),
            button: tc("calc.paceTable.finderButton"),
            error: tc("calc.paceTable.finderError"),
            outOfRange: tc("calc.paceTable.finderOutOfRange"),
            summary: tc("calc.paceTable.finderSummary"),
          }}
        />
        <ScrollRegion label={tc("calc.paceTable.caption")}>
          <table className="w-full text-md">
            <caption className="pb-2 text-left text-sm font-semibold text-ink">{tc("calc.paceTable.caption")}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.paceTable.colPace")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.paceTable.colTime")}</th>
                <th scope="col" className="py-2 font-medium">{tc("calc.paceTable.colSpeed")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.paceSecPerKm} id={paceRowId(r.paceSecPerKm)} className="border-b border-line last:border-0 aria-[current=true]:bg-lane">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold tabular-nums text-ink">{r.pace}</th>
                  <td className="py-2 pr-3 tabular-nums text-ink">{r.time}</td>
                  <td className="py-2 tabular-nums text-ink">{String(r.speedKmh.toFixed(1)).replace(".", ",")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </Card>
      <div className="print:hidden">
        <CopyCodeButton
          code={paceTableTsv(def, [tc("calc.paceTable.colPace"), tc("calc.paceTable.colTime"), tc("calc.paceTable.colSpeed")])}
          label={tc("calc.paceTable.copy")}
          copied={tc("calc.paceTable.copied")}
          failed={tc("calc.paceTable.copyFailed")}
        />
      </div>
      <PrintButton label={tc("calc.paceTable.print")} />
      <PaceTablePrintSheet title={title} rows={rows} />
      {def.ultra ? (
        <section className="flex flex-col gap-2">
          <SectionTitle size="lg">{tc("calc.paceTable.ultra.splitsTitle")}</SectionTitle>
          <Card>
            <ScrollRegion label={tc("calc.paceTable.ultra.splitsCaption")}>
              <table className="w-full text-md">
                <caption className="pb-2 text-left text-sm font-semibold text-ink">{tc("calc.paceTable.ultra.splitsCaption")}</caption>
                <thead>
                  <tr className="border-b border-line text-left text-sm text-muted">
                    <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.paceTable.ultra.colPoint")}</th>
                    {ULTRA_SPLIT_PACES_SEC.map((p) => (
                      <th key={p} scope="col" className="py-2 pr-3 font-medium">{formatPace(p)} /km</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {splits.map((r) => (
                    <tr key={r.distanceKm} className="border-b border-line last:border-0">
                      <th scope="row" className="py-2 pr-3 text-left font-semibold tabular-nums text-ink">
                        {r.isFinish ? `${tc("calc.paceTable.ultra.finish")} (${kmLabel(r.distanceKm)})` : kmLabel(r.distanceKm)}
                      </th>
                      {r.times.map((time, i) => (
                        <td key={ULTRA_SPLIT_PACES_SEC[i]} className="py-2 pr-3 tabular-nums text-ink">{time}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
          </Card>
          <p className="max-w-prose text-sm text-muted">{tc("calc.paceTable.ultra.note")}</p>
        </section>
      ) : null}
      <p className="max-w-prose text-xs text-muted">{tc("calc.paceTable.disclaimer")}</p>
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
      <section className="flex flex-col gap-2">
        <SectionTitle size="lg">{tc("calc.paceTable.others")}</SectionTitle>
        <ul className="flex flex-wrap gap-2">
          {PACE_TABLE_DISTANCES.filter((d) => d.slug !== def.slug).map((d) => (
            <li key={d.slug}>
              <Link href={`/tabela-tempa/${d.slug}`} className="flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line">
                {tc(key(d.slug, "name"))}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <RelatedContent refs={relatedForDistanceKm(def.distanceKm)} exclude={links.map((l) => l.href)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </div>
  );
}
