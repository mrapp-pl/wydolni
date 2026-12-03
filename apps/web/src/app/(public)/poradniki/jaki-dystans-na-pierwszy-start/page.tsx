import type { Metadata } from "next";
import Link from "next/link";
import { raceTimeFromPace } from "@wydolni/core/calculators";
import { PLAN_PAGES } from "@wydolni/core/plan-page";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { relatedForGuide } from "@wydolni/core/related-content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

const PATH = "/poradniki/jaki-dystans-na-pierwszy-start";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

/** Even paces (s/km) shown in the table: 5:00, 6:00 and 7:00 min/km. */
const PACES_S = [300, 360, 420] as const;

const ROWS = [
  { slug: "5-km", label: "distance5k" },
  { slug: "10-km", label: "distance10k" },
  { slug: "polmaraton", label: "distanceHm" },
  { slug: "maraton", label: "distanceMarathon" },
] as const;

export const metadata: Metadata = {
  title: tc("guides.firstRaceDistance.title"),
  description: tc("guides.firstRaceDistance.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.firstRaceDistance.title"),
    description: tc("guides.firstRaceDistance.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.firstRaceDistance.title"),
    description: tc("guides.firstRaceDistance.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.firstRaceDistance.faq.q${n}`),
  a: tc(`guides.firstRaceDistance.faq.a${n}`),
}));

const TOOLS = [
  ["/plan-na-cel", "toolPlanGoal"],
  ["/starty", "toolStarty"],
  ["/poradniki/pierwszy-start-na-5-km", "toolFirst5k"],
  ["/poradniki/pierwsze-10-km", "toolFirst10k"],
  ["/poradniki/pierwszy-polmaraton", "toolFirstHalf"],
  ["/plany", "toolPlans"],
] as const;

type SectionName = "logistics" | "choose" | "sources";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.firstRaceDistance.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.firstRaceDistance.${name}Body`)}</p>
    </section>
  );
}

export default function FirstRaceDistanceGuidePage() {
  const rows = ROWS.flatMap((r) => {
    const plan = PLAN_PAGES.find((p) => p.slug === r.slug);
    if (!plan) return [];
    const times = PACES_S.map((pace) => raceTimeFromPace(plan.distanceKm, pace));
    return times.every((x) => x !== null)
      ? [{ ...r, weeks: plan.weeks, times: times.map((x) => formatDuration(Math.round(x!.timeSeconds))) }]
      : [];
  });
  const caption = tc("guides.firstRaceDistance.tableCaption");
  const graph = [
    articleJsonLd({
      headline: tc("guides.firstRaceDistance.title"),
      description: tc("guides.firstRaceDistance.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.firstRaceDistance.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("jaki-dystans-na-pierwszy-start")}
        title={tc("guides.firstRaceDistance.name")}
        path={PATH}
        lead={tc("guides.firstRaceDistance.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.firstRaceDistance.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.firstRaceDistance.${key}` as ContentKey) }))}
        related={relatedForGuide("jaki-dystans-na-pierwszy-start")}
        faq={{ title: tc("guides.firstRaceDistance.faqTitle"), items: FAQ }}
      >
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstRaceDistance.tableTitle")}</h2>
        <Card>
          <ScrollRegion label={caption}>
            <table className="w-full text-md">
              <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
              <thead>
                <tr className="border-b border-line text-left text-sm text-muted">
                  <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.firstRaceDistance.colDistance")}</th>
                  {PACES_S.map((pace) => (
                    <th key={pace} scope="col" className="py-2 pr-3 font-medium">{tc("guides.firstRaceDistance.colTime", { pace: formatPace(pace) })}</th>
                  ))}
                  <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.firstRaceDistance.colWeeks")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.slug} className="border-b border-line last:border-0">
                    <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">
                      <Link href={`/plany/${r.slug}`} className="inline-flex min-h-11 items-center text-accent underline">
                        {tc(`guides.firstRaceDistance.${r.label}`)}
                      </Link>
                    </th>
                    {r.times.map((v, k) => (
                      <td key={k} className="py-2 pr-3 tabular-nums text-ink">{v}</td>
                    ))}
                    <td className="py-2 pr-3 tabular-nums text-ink">{tc("guides.firstRaceDistance.colWeeksValue", { weeks: r.weeks })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        </Card>
        <p className="max-w-prose text-xs text-muted">{tc("guides.firstRaceDistance.tableNote")}</p>
      </section>
      <Section name="logistics" />
      <Section name="choose" />
      <Section name="sources" />
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
