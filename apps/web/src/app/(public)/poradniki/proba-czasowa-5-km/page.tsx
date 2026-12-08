import type { Metadata } from "next";
import { riegel } from "@wydolni/core/predict";
import { formatDuration, formatPace, paceFrom } from "@wydolni/core/time";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/proba-czasowa-5-km";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-03";
export const MODIFIED = "2026-12-03";

export const SECTIONS = ["why", "route", "warmup", "pacing", "result"] as const;

export const metadata: Metadata = {
  title: tc("guides.timeTrial.title"),
  description: tc("guides.timeTrial.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.timeTrial.title"),
    description: tc("guides.timeTrial.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.timeTrial.title"),
    description: tc("guides.timeTrial.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.timeTrial.faq.q${n}`),
  a: tc(`guides.timeTrial.faq.a${n}`),
}));

/** Przykład liczony przez rdzeń: próba 5 km w 25:00. */
export const EXAMPLE = { km: 5, timeSeconds: 1500, targetKm: 10 } as const;

const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("fitnessIndex"), "toolIndex"],
  [calcPath("cooper"), "toolCooper"],
  [calcPath("predict"), "toolPredict"],
  [calcPath("trainingPaces"), "toolPaces"],
  ["/slownik/time-trial-proba-czasowa", "toolGlossary"],
  ["/poradniki/pierwszy-start-na-5-km", "toolFirst5k"],
];

export default function TimeTrialGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.timeTrial.title"),
      description: tc("guides.timeTrial.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.timeTrial.name"), PATH)),
  ];

  return (
    <>
      <ArticleLayout
        related={relatedForGuide("proba-czasowa-5-km")}
        title={tc("guides.timeTrial.name")}
        path={PATH}
        lead={tc("guides.timeTrial.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.timeTrial.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.timeTrial.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.timeTrial.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc(`guides.timeTrial.${s}Title` as ContentKey)}</SectionTitle>
          <p className="text-md text-ink">{tc(`guides.timeTrial.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      <Card className="flex flex-col gap-2">
        <SectionTitle size="lg">{tc("guides.timeTrial.exampleTitle")}</SectionTitle>
        <p className="max-w-prose text-md text-ink">
          {tc("guides.timeTrial.exampleBody", {
            time: formatDuration(EXAMPLE.timeSeconds),
            pace: formatPace(paceFrom(EXAMPLE.timeSeconds, EXAMPLE.km) ?? 0),
            tenK: formatDuration(riegel(EXAMPLE.timeSeconds, EXAMPLE.km, EXAMPLE.targetKm) ?? 0),
          })}
        </p>
      </Card>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
