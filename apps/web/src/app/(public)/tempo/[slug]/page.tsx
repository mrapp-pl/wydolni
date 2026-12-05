import type { Metadata } from "next";
import Link from "next/link";
import { relatedForDistanceKm } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { notFound } from "next/navigation";
import { formatDistance } from "@wydolni/core/calculators";
import { paceTargetShareIntro, rowLinkUrl, splitRowAnchorId, type SplitRowTable } from "@wydolni/core/share-message";
import { RACE_TARGETS, raceTargetBySlug, raceTargetFaqValues, raceTargetPlan, type RaceTargetRow } from "@wydolni/core/race-targets";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { t } from "@wydolni/ui-tokens/i18n";
import { calcPath } from "@/components/calc/registry";
import { CopyRowLinkButton } from "@/components/calc/CopyRowLinkButton";
import { PaceShareButton } from "@/components/calc/PaceShareButton";
import { RaceTargetPrintSheet } from "@/components/calc/RaceTargetPrintSheet";
import { PrintButton } from "@/components/ui/PrintButton";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, CONTENT_MODIFIED } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { Disclosure } from "@/components/ui/Disclosure";
import { H2_CLASS, PAGE_STACK } from "@/components/ui/layout";
import { InShort } from "@/components/article/InShort";
import { NextStepCard } from "@/components/article/NextStepCard";
import { FreeNote } from "@/components/site/FreeNote";
import { PRERENDERED, prerenderSubset } from "@/lib/prerender";

// Zamknięta lista adresów (jak /kalkulatory/[slug]): nieznany adres → HTTP 404 z `noindex`.
// Przy budowie tylko wybrane adresy (lib/prerender.ts); pozostałe renderują się przy pierwszym wejściu i trafiają do pamięci ISR.
export const instant = false;
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return prerenderSubset(RACE_TARGETS.map((r) => r.slug), PRERENDERED.tempo).map((slug) => ({ slug }));
}

const key = (slug: string, field: string) => `calc.targets.items.${slug}.${field}` as ContentKey;

export async function generateMetadata({ params }: PageProps<"/tempo/[slug]">): Promise<Metadata> {
  const target = raceTargetBySlug((await params).slug);
  if (!target) return { title: t("site.notFound.title"), robots: { index: false } };
  const title = tc(key(target.slug, "title"));
  const description = tc(key(target.slug, "description"));
  const url = absoluteUrl(`/tempo/${target.slug}`);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website" }, // image: from this segment's opengraph-image.tsx
  };
}

function SplitTable({ caption, rows, table, pageUrl }: { caption: string; rows: RaceTargetRow[]; table: SplitRowTable; pageUrl: string }) {
  return (
    <ScrollRegion label={caption}>
      <table className="w-full text-md">
        <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-left text-sm text-muted">
            <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.targets.colKm")}</th>
            <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.targets.colElapsed")}</th>
            <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.targets.colPace")}</th>
            <th scope="col" className="py-2 font-medium print:hidden">
              <span className="sr-only">{tc("calc.targets.colLink")}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const anchor = splitRowAnchorId(table, r.distanceKm);
            const rowName = r.isFinish
              ? tc("calc.targets.finishLabel", { km: formatDistance(r.distanceKm, 2) })
              : tc("calc.targets.kmLabel", { km: r.distanceKm });
            return (
            <tr key={r.distanceKm} id={anchor} className="scroll-mt-24 border-b border-line target:bg-lane last:border-0">
              <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">
                {rowName}
              </th>
              <td className="py-2 pr-3 tabular-nums text-ink">{r.elapsed}</td>
              <td className="py-2 pr-3 tabular-nums text-ink">
                {r.pace} {tc("calc.targets.paceUnit")}
              </td>
              <td className="py-1 print:hidden">
                <CopyRowLinkButton
                  url={rowLinkUrl(pageUrl, anchor)}
                  label={tc("calc.targets.rowLinkLabel", { row: rowName })}
                  copied={tc("calc.targets.rowLinkCopied")}
                  failed={tc("calc.targets.rowLinkFailed")}
                />
              </td>
            </tr>
            );
          })}
        </tbody>
      </table>
    </ScrollRegion>
  );
}

export default async function RaceTargetPage({ params }: PageProps<"/tempo/[slug]">) {
  const target = raceTargetBySlug((await params).slug);
  if (!target) notFound();
  const plan = raceTargetPlan(target);
  const title = tc(key(target.slug, "title"));
  const name = tc(key(target.slug, "name"));
  const path = `/tempo/${target.slug}`;
  const lead = tc(key(target.slug, "lead"), { pace: plan.averagePace });
  const faqValues = raceTargetFaqValues(target);
  const faq = [1, 2, 3].map((n) => ({
    q: tc(key(target.slug, `faq${n}q`)),
    a: tc(key(target.slug, `faq${n}a`), faqValues),
  }));
  const prediction = target.distance === "marathon" ? "marathon" : "predict";
  const paceCalc = target.distance === "5k" ? "fiveTarget" : target.distance === "10k" ? "tenTarget" : null;
  const ultra = target.distance === "50k" || target.distance === "100k";
  const calcLinks = [
    { href: "/tempo", label: tc("calc.targets.homeCrumb") },
    { href: calcPath(prediction), label: t(`calc.tabs.${prediction}`) },
    ...(paceCalc ? [{ href: calcPath(paceCalc), label: t(`calc.tabs.${paceCalc}`) }] : []),
    { href: calcPath("pace"), label: t("calc.tabs.pace") },
    ...(ultra
      ? [
          { href: `/tabela-tempa/${target.distanceKm}-km`, label: tc("calc.targets.linkUltraTable", { km: target.distanceKm }) },
          { href: "/poradniki/pierwszy-bieg-na-50-km", label: tc("calc.targets.linkUltraGuide") },
        ]
      : []),
  ];

  const crumbs = [

    { name: t("calc.common.home"), path: "/" },

    { name: tc("calc.targets.homeCrumb"), path: "/tempo" },

    { name, path },

  ];

  const graph = [
    {
      "@type": "WebPage",
      name: title,
      description: tc(key(target.slug, "description")),
      url: absoluteUrl(path),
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

  const [nextLink, ...moreLinks] = calcLinks.filter((l) => l.href !== "/tempo");
  const others = RACE_TARGETS.filter((r) => r.slug !== target.slug);
  const pill = "flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line";

  return (
    <div className={PAGE_STACK}>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={title} />
      <InShort>{lead}</InShort>
      <FreeNote />
      <Card>
        <p className="text-sm text-muted">{tc("calc.targets.avgPace")}</p>
        <p className="text-xl font-bold tabular-nums text-ink">
          {plan.averagePace} {tc("calc.targets.paceUnit")}
        </p>
      </Card>
      <Card>
        <SplitTable caption={tc("calc.targets.tableEven", { step: target.stepKm })} rows={plan.even} table="even" pageUrl={absoluteUrl(path)} />
      </Card>
      <Card>
        <SplitTable caption={tc("calc.targets.tableNegative")} rows={plan.negative} table="negative" pageUrl={absoluteUrl(path)} />
      </Card>
      <div className="flex flex-col gap-3 print:hidden">
        <PaceShareButton
          intro={paceTargetShareIntro(name, plan.averagePace)}
          url={absoluteUrl(path)}
          labels={{
            button: tc("calc.targets.shareButton"),
            hint: tc("calc.targets.shareHint"),
            copied: tc("calc.targets.shareCopied"),
            failed: tc("calc.targets.shareFailed"),
          }}
        />
        <PrintButton label={tc("calc.targets.print")} />
      </div>
      <RaceTargetPrintSheet title={title} stepKm={target.stepKm} averagePace={plan.averagePace} even={plan.even} negative={plan.negative} />
      <p className="max-w-prose text-xs text-muted">{tc("calc.targets.disclaimer")}</p>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className={H2_CLASS}>{tc("calc.targets.faqTitle")}</h2>
        {faq.map((f) => (
          <Disclosure key={f.q} summary={f.q}>
            {f.a}
          </Disclosure>
        ))}
      </section>
      {nextLink ? <NextStepCard href={nextLink.href} label={nextLink.label} /> : null}
      <div className="max-w-prose">
        <Disclosure summary={tc("calc.targets.linksTitle")}>
          <p className="mb-3 text-sm text-muted">{tc("calc.targets.ctaLead")}</p>
          <ul className="flex flex-wrap gap-2">
            {moreLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={pill}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </Disclosure>
      </div>
      <div className="max-w-prose">
        <Disclosure summary={`${tc("calc.targets.others")} (${others.length})`}>
          <ul className="flex flex-wrap gap-2">
            {others.map((r) => (
              <li key={r.slug}>
                <Link href={`/tempo/${r.slug}`} className={pill}>
                  {tc(key(r.slug, "name"))}
                </Link>
              </li>
            ))}
          </ul>
        </Disclosure>
      </div>
      <RelatedContent refs={relatedForDistanceKm(target.distanceKm)} exclude={calcLinks.map((l) => l.href)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </div>
  );
}
