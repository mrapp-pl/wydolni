import type { Metadata } from "next";
import Link from "next/link";
import { PACE_PAGES, adjacentPacePages, pacePageData, pacePageSlug, raceTargetsNearPace, tableToTsv } from "@wydolni/core/pace-table";
import { formatDecimal } from "@wydolni/core/calculators";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { Disclosure } from "@/components/ui/Disclosure";
import { H2_CLASS, PAGE_STACK } from "@/components/ui/layout";
import { InShort } from "@/components/article/InShort";
import { NextStepCard } from "@/components/article/NextStepCard";
import { FreeNote } from "@/components/site/FreeNote";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

const pathOf = (paceSecPerKm: number) => `/tabela-tempa/${pacePageSlug(paceSecPerKm)}`;

const DIST_LABEL_KEY = { "5k": "dist5k", "10k": "dist10k", hm: "distHm", marathon: "distMarathon" } as const;

function copy(paceSecPerKm: number) {
  const data = pacePageData(paceSecPerKm);
  if (!data) throw new Error(`Invalid pace page: ${paceSecPerKm}`);
  const speed = formatDecimal(data.speedKmh, 1);
  const time = (key: string) => data.times.find((x) => x.key === key)?.time ?? "";
  const params = { pace: data.pace, speed, t5k: time("5k"), t10k: time("10k"), thm: time("hm"), tmarathon: time("marathon") };
  const k = (field: string, extra?: Record<string, string | number>) => tc(`calc.paceTable.pacePage.${field}` as ContentKey, { ...params, ...extra });
  return { data, k };
}

export function pacePageMetadata(paceSecPerKm: number): Metadata {
  const { k } = copy(paceSecPerKm);
  const title = k("title");
  const description = k("description");
  const url = absoluteUrl(pathOf(paceSecPerKm));
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

/** One pace (min/km): speed and finish times for 5 km, 10 km, half marathon and marathon, FAQ and links. */
export function PacePage({ paceSecPerKm }: { paceSecPerKm: number }) {
  const { data, k } = copy(paceSecPerKm);
  const path = pathOf(paceSecPerKm);
  const title = k("title");
  const faq = [1, 2, 3].map((n) => ({ q: k(`faq${n}q`), a: k(`faq${n}a`) }));
  const goals = raceTargetsNearPace(paceSecPerKm);
  const { prev, next } = adjacentPacePages(paceSecPerKm);
  const links = [
    { href: calcPath("pace"), label: tc("calc.paceTable.linkPace") },
    { href: calcPath("predict"), label: tc("calc.paceTable.linkPredict") },
    { href: "/tabela-tempa/10-km", label: tc("calc.paceTable.items.10-km.name") },
    { href: "/tempo", label: tc("calc.paceTable.hubLink") },
  ];
  const rows = data.times.map((x) => [k(DIST_LABEL_KEY[x.key]), x.time]);
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: tc("calc.paceTable.homeCrumb"), path: "/tabela-tempa" },
    { name: k("name"), path },
  ];
  const graph = [
    {
      "@type": "WebPage",
      name: title,
      description: k("description"),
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
  const pill = "flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line";

  const [nextLink, ...moreLinks] = links;

  return (
    <div className={PAGE_STACK}>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={title} />
      <InShort>{k("lead")}</InShort>
      <FreeNote />
      <Card>
        <ScrollRegion label={k("caption")}>
          <table className="w-full text-md">
            <caption className="pb-2 text-left text-sm font-semibold text-ink">{k("caption")}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{k("colDistance")}</th>
                <th scope="col" className="py-2 font-medium">{k("colTime")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, time]) => (
                <tr key={label} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">{label}</th>
                  <td className="py-2 tabular-nums text-ink">{time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </Card>
      <div className="print:hidden">
        <CopyCodeButton
          code={tableToTsv([k("colDistance"), k("colTime")], rows)}
          label={tc("calc.paceTable.copy")}
          copied={tc("calc.paceTable.copied")}
          failed={tc("calc.paceTable.copyFailed")}
        />
      </div>
      <p className="max-w-prose text-xs text-muted">{k("disclaimer")}</p>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className={H2_CLASS}>{k("faqTitle")}</h2>
        {faq.map((f) => (
          <Disclosure key={f.q} summary={f.q}>
            {f.a}
          </Disclosure>
        ))}
      </section>
      {nextLink ? <NextStepCard href={nextLink.href} label={nextLink.label} /> : null}
      {goals.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className={H2_CLASS}>{k("linkGoalsTitle")}</h2>
          <ul className="flex flex-wrap gap-2">
            {goals.map((g) => (
              <li key={g.slug}>
                <Link href={`/tempo/${g.slug}`} className={pill}>{tc(`calc.targets.items.${g.slug}.name` as ContentKey)}</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="max-w-prose">
        <Disclosure summary={tc("calc.paceTable.linksTitle")}>
          <ul className="flex flex-wrap gap-2">
            {moreLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={pill}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </Disclosure>
      </div>
      <nav aria-label={k("neighbourNav")} className="flex flex-wrap gap-2">
        {prev !== null ? <Link href={pathOf(prev)} className={pill}>{tc("calc.paceTable.pacePage.prevPace", { pace: pacePageData(prev)?.pace ?? "" })}</Link> : null}
        {next !== null ? <Link href={pathOf(next)} className={pill}>{tc("calc.paceTable.pacePage.nextPace", { pace: pacePageData(next)?.pace ?? "" })}</Link> : null}
      </nav>
      <div className="max-w-prose">
        <Disclosure summary={`${k("otherPaces")} (${PACE_PAGES.length - 1})`}>
          <ul className="flex flex-wrap gap-2">
            {PACE_PAGES.filter((p) => p !== paceSecPerKm).map((p) => (
              <li key={p}>
                <Link href={pathOf(p)} className={pill}>{tc("calc.paceTable.pacePage.linkPaceName", { pace: pacePageData(p)?.pace ?? "" })}</Link>
              </li>
            ))}
          </ul>
        </Disclosure>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </div>
  );
}
