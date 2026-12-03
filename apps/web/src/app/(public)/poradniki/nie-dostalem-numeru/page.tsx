import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { relatedForGuide } from "@wydolni/core/related-content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/nie-dostalem-numeru";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.noBib.title"),
  description: tc("guides.noBib.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.noBib.title"),
    description: tc("guides.noBib.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.noBib.title"),
    description: tc("guides.noBib.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.noBib.faq.q${n}`),
  a: tc(`guides.noBib.faq.a${n}`),
}));

const TOOLS = [
  ["/starty", "toolStarty"],
  ["/plan-na-cel", "toolPlan"],
  ["/poradniki/pierwszy-parkrun", "toolParkrun"],
  ["/kalkulatory/prognoza-wyniku", "toolPrediction"],
  ["/slownik", "toolGlossary"],
] as const;

export const SECTIONS = ["official", "free", "own", "plan"] as const;

export default function RaceResultsGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.noBib.title"),
      description: tc("guides.noBib.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.noBib.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("nie-dostalem-numeru")}
        title={tc("guides.noBib.name")}
        path={PATH}
        lead={tc("guides.noBib.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.noBib.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.noBib.${key}` as ContentKey) }))}
        related={relatedForGuide("nie-dostalem-numeru")}
        faq={{ title: tc("guides.noBib.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.noBib.${s}Title`)}</h2>
          <p className="text-md text-ink">{tc(`guides.noBib.${s}Body`)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
