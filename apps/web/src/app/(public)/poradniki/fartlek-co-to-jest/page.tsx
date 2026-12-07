import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/fartlek-co-to-jest";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-04";
export const MODIFIED = "2026-12-04";

export const SECTIONS = ["what", "diff", "start", "pace", "when"] as const;

export const metadata: Metadata = {
  title: tc("guides.fartlek.title"),
  description: tc("guides.fartlek.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.fartlek.title"),
    description: tc("guides.fartlek.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.fartlek.title"),
    description: tc("guides.fartlek.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.fartlek.faq.q${n}`),
  a: tc(`guides.fartlek.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("intervalSession"), "tool0"],
  [calcPath("trainingPaces"), "tool1"],
  ["/poradniki/interwaly-biegowe", "tool2"],
  ["/poradniki/rozgrzewka-przed-biegiem", "tool3"],
  ["/slownik/fartlek", "tool4"],
];

export default function GuideFartlekPage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.fartlek.title"),
      description: tc("guides.fartlek.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.fartlek.name"), PATH)),
  ];

  return (
    <>
      <ArticleLayout
        title={tc("guides.fartlek.name")}
        path={PATH}
        lead={tc("guides.fartlek.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.fartlek.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.fartlek.${key}` as ContentKey) }))}
        related={relatedForGuide("fartlek-co-to-jest")}
        faq={{ title: tc("guides.fartlek.faqTitle"), items: FAQ }}
      >
        {SECTIONS.map((s) => (
          <section key={s} className="flex max-w-prose flex-col gap-2">
            <SectionTitle size="lg">{tc(`guides.fartlek.${s}Title` as ContentKey)}</SectionTitle>
            <p className="text-md text-ink">{tc(`guides.fartlek.${s}Body` as ContentKey)}</p>
          </section>
        ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
