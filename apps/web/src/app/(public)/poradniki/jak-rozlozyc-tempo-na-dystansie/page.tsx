import type { Metadata } from "next";
import { DISTANCE_KM } from "@wydolni/core/paces";
import { SPLIT_STRATEGY_PERCENT, splitStrategyTable, type SplitStrategyId } from "@wydolni/core/split-strategy";
import { formatDuration } from "@wydolni/core/time";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { relatedForGuide } from "@wydolni/core/related-content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/jak-rozlozyc-tempo-na-dystansie";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

/** Przykłady: 10 km w 50:00 i półmaraton w 1:45:00 (strony /tempo/10-km-50-min i /tempo/polmaraton-1-45). */
export const EXAMPLES = [
  { key: "distance10", distanceKm: DISTANCE_KM["10k"], timeSeconds: 50 * 60 },
  { key: "distanceHalf", distanceKm: DISTANCE_KM.hm, timeSeconds: 105 * 60 },
] as const;

export const metadata: Metadata = {
  title: tc("guides.pacingSplits.title"),
  description: tc("guides.pacingSplits.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.pacingSplits.title"),
    description: tc("guides.pacingSplits.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.pacingSplits.title"),
    description: tc("guides.pacingSplits.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.pacingSplits.faq.q${n}`),
  a: tc(`guides.pacingSplits.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("splitBalance"), "toolSplit"],
  ["/narzedzia/negative-split", "toolNegative"],
  ["/poradniki/jak-czytac-opaske-tempa", "toolBand"],
  ["/tempo/10-km-50-min", "tool10"],
  ["/tempo/polmaraton-1-45", "toolHalf"],
  ["/slownik/negative-split", "toolGlossary"],
] as const;

const STRATEGY_KEYS: Record<SplitStrategyId, string> = {
  even: tc("guides.pacingSplits.strategy.even"),
  negative: tc("guides.pacingSplits.strategy.negative"),
  positive: tc("guides.pacingSplits.strategy.positive"),
};

export default function PacingSplitsGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.pacingSplits.title"),
      description: tc("guides.pacingSplits.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.pacingSplits.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("jak-rozlozyc-tempo-na-dystansie")}
        title={tc("guides.pacingSplits.name")}
        path={PATH}
        lead={tc("guides.pacingSplits.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.pacingSplits.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.pacingSplits.${key}` as ContentKey) }))}
        related={relatedForGuide("jak-rozlozyc-tempo-na-dystansie")}
        faq={{ title: tc("guides.pacingSplits.faqTitle"), items: FAQ }}
      >
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.pacingSplits.whatTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.pacingSplits.whatBody", { percent: SPLIT_STRATEGY_PERCENT })}</p>
      </section>
      <h2 className="text-lg font-semibold text-ink">{tc("guides.pacingSplits.tableTitle")}</h2>
      {EXAMPLES.map((ex) => {
        const caption = tc("guides.pacingSplits.tableCaption", {
          distance: tc(`guides.pacingSplits.${ex.key}`, { time: formatDuration(ex.timeSeconds) }),
        });
        return (
          <Card key={ex.key}>
            <ScrollRegion label={caption}>
              <table className="w-full text-md">
                <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
                <thead>
                  <tr className="border-b border-line text-left text-sm text-muted">
                    <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.pacingSplits.colStrategy")}</th>
                    <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.pacingSplits.colFirst")}</th>
                    <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.pacingSplits.colSecond")}</th>
                    <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.pacingSplits.colHalf")}</th>
                    <th scope="col" className="py-2 font-medium">{tc("guides.pacingSplits.colFinish")}</th>
                  </tr>
                </thead>
                <tbody>
                  {splitStrategyTable(ex.distanceKm, ex.timeSeconds).map((r) => (
                    <tr key={r.id} className="border-b border-line last:border-0">
                      <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">{STRATEGY_KEYS[r.id]}</th>
                      <td className="py-2 pr-3 tabular-nums text-ink">{r.firstPace}</td>
                      <td className="py-2 pr-3 tabular-nums text-ink">{r.secondPace}</td>
                      <td className="py-2 pr-3 tabular-nums text-ink">{r.halfTime}</td>
                      <td className="py-2 tabular-nums text-ink">{r.finishTime}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
          </Card>
        );
      })}
      <p className="max-w-prose text-sm text-muted">{tc("guides.pacingSplits.tableNote")}</p>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.pacingSplits.thinkTitle")}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {(["t1", "t2", "t3"] as const).map((k) => (
            <li key={k} className="text-md text-ink">{tc(`guides.pacingSplits.think.${k}`)}</li>
          ))}
        </ul>
      </section>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
