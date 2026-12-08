import type { Metadata } from "next";
import { distanceForLaps, formatDecimal, formatDistance, trackLapsTable } from "@wydolni/core/calculators";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/bieznia-lekkoatletyczna";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";
export const TRACK_LAP_M = 400;
/** Przykład w tekście: 8 × 400 m. */
export const EXAMPLE_REPS = 8;

export const metadata: Metadata = {
  title: tc("guides.track.title"),
  description: tc("guides.track.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.track.title"),
    description: tc("guides.track.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.track.title"),
    description: tc("guides.track.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.track.faq.q${n}`),
  a: tc(`guides.track.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("trackLaps"), "toolLaps"],
  [calcPath("trackSplits"), "toolSplits"],
  [calcPath("intervalSession"), "toolInterval"],
  ["/poradniki/gdzie-biegac-nawierzchnie", "toolSurfaces"],
  ["/poradniki/proba-czasowa-5-km", "toolTimeTrial"],
  ["/narzedzia/stoper-interwalow", "toolTimer"],
  ["/slownik", "toolGlossary"],
];

/** Wiersze tabeli: dystans → okrążenia 400 m, liczone helperem z @wydolni/core. */
export function lapRows(): string[][] {
  return trackLapsTable(TRACK_LAP_M).map((r) => [tc(`guides.track.race.${r.id}`), formatDecimal(r.laps, 1)]);
}

export default function TrackGuidePage() {
  const exampleKm = formatDistance(distanceForLaps(EXAMPLE_REPS, TRACK_LAP_M) ?? 0);
  const graph = [
    articleJsonLd({
      headline: tc("guides.track.title"),
      description: tc("guides.track.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.track.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.track.name")}
        path={PATH}
        lead={tc("guides.track.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.track.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.track.${key}` as ContentKey) }))}
        related={relatedForGuide("bieznia-lekkoatletyczna")}
        faq={{ title: tc("guides.track.faqTitle"), items: FAQ }}
      >
      <section className="flex max-w-prose flex-col gap-2">
        <SectionTitle size="lg">{tc("guides.track.lapsTitle")}</SectionTitle>
        <p className="text-md text-ink">{tc("guides.track.lapsBody")}</p>
      </section>
      <Card>
        <ResultTable
          caption={tc("guides.track.tableCaption")}
          columns={[{ label: tc("guides.track.colDistance") }, { label: tc("guides.track.colLaps") }]}
          rows={lapRows()}
        />
        <p className="mt-2 text-md text-ink">{tc("guides.track.tableNote")}</p>
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <SectionTitle size="lg">{tc("guides.track.lanesTitle")}</SectionTitle>
        <p className="text-md text-ink">{tc("guides.track.lanesBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <SectionTitle size="lg">{tc("guides.track.sessionTitle")}</SectionTitle>
        <p className="text-md text-ink">{tc("guides.track.sessionBody", { laps: EXAMPLE_REPS, km: exampleKm })}</p>
      </section>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
