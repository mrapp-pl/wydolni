import type { Metadata } from "next";
import { t10kFromResult, zonePace } from "@wydolni/core/paces";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/bieg-tempowy-co-to-jest";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-03";
export const MODIFIED = "2026-12-03";

export const SECTIONS = ["what", "feel", "session", "who"] as const;

export const metadata: Metadata = {
  title: tc("guides.tempoRun.title"),
  description: tc("guides.tempoRun.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.tempoRun.title"),
    description: tc("guides.tempoRun.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.tempoRun.title"),
    description: tc("guides.tempoRun.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.tempoRun.faq.q${n}`),
  a: tc(`guides.tempoRun.faq.a${n}`),
}));

/** Przykład liczony przez rdzeń: wynik 5 km w 25:00 → tempo biegu tempowego (strefa Q). */
export const EXAMPLE = { kind: "10k", timeSeconds: 3000 } as const;

const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("tempoSession"), "toolSession"],
  [calcPath("trainingPaces"), "toolPaces"],
  [calcPath("intensitySplit"), "toolSplit"],
  ["/poradniki/interwaly-biegowe", "toolIntervals"],
  ["/poradniki/jak-wolno-biegac", "toolEasy"],
  ["/slownik/bieg-tempowy", "toolGlossary"],
];

export default function TempoRunGuidePage() {
  const tempo = zonePace(t10kFromResult(EXAMPLE) ?? 0, "Q");
  const graph = [
    articleJsonLd({
      headline: tc("guides.tempoRun.title"),
      description: tc("guides.tempoRun.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.tempoRun.name"), PATH)),
  ];

  return (
    <>
      <ArticleLayout
        related={relatedForGuide("bieg-tempowy-co-to-jest")}
        title={tc("guides.tempoRun.name")}
        path={PATH}
        lead={tc("guides.tempoRun.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.tempoRun.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.tempoRun.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.tempoRun.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc(`guides.tempoRun.${s}Title` as ContentKey)}</SectionTitle>
          <p className="text-md text-ink">{tc(`guides.tempoRun.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      <Card className="flex flex-col gap-2">
        <SectionTitle size="lg">{tc("guides.tempoRun.exampleTitle")}</SectionTitle>
        <p className="max-w-prose text-md text-ink">
          {tc("guides.tempoRun.exampleBody", { time: formatDuration(EXAMPLE.timeSeconds), fast: formatPace(tempo.fast), slow: formatPace(tempo.slow) })}
        </p>
      </Card>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
