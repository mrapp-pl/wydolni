import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/jak-biegac-szybciej";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-04";
export const MODIFIED = "2026-12-04";

export const SECTIONS = ["base", "easy", "one", "paces", "patience"] as const;

export const metadata: Metadata = {
  title: tc("guides.runFaster.title"),
  description: tc("guides.runFaster.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.runFaster.title"),
    description: tc("guides.runFaster.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.runFaster.title"),
    description: tc("guides.runFaster.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.runFaster.faq.q${n}`),
  a: tc(`guides.runFaster.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("trainingPaces"), "tool0"],
  [calcPath("intensitySplit"), "tool1"],
  ["/poradniki/jak-wolno-biegac", "tool2"],
  ["/poradniki/bieg-tempowy-co-to-jest", "tool3"],
  ["/poradniki/fartlek-co-to-jest", "tool4"],
  ["/tempo", "tool5"],
];

export default function GuideRunFasterPage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.runFaster.title"),
      description: tc("guides.runFaster.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.runFaster.name"), PATH)),
  ];

  return (
    <>
      <ArticleLayout
        title={tc("guides.runFaster.name")}
        path={PATH}
        lead={tc("guides.runFaster.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.runFaster.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.runFaster.${key}` as ContentKey) }))}
        related={relatedForGuide("jak-biegac-szybciej")}
        faq={{ title: tc("guides.runFaster.faqTitle"), items: FAQ }}
      >
        {SECTIONS.map((s) => (
          <section key={s} className="flex max-w-prose flex-col gap-2">
            <SectionTitle size="lg">{tc(`guides.runFaster.${s}Title` as ContentKey)}</SectionTitle>
            <p className="text-md text-ink">{tc(`guides.runFaster.${s}Body` as ContentKey)}</p>
          </section>
        ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
