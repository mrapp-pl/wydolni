import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/pierwszy-bieg-na-50-km";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-04";
export const MODIFIED = "2026-12-04";

export const SECTIONS = ["choose", "pace", "walk", "cutoff", "plan"] as const;

export const metadata: Metadata = {
  title: tc("guides.first50k.title"),
  description: tc("guides.first50k.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.first50k.title"),
    description: tc("guides.first50k.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.first50k.title"),
    description: tc("guides.first50k.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.first50k.faq.q${n}`),
  a: tc(`guides.first50k.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("kmEffort"), "tool0"],
  [calcPath("cutoff"), "tool1"],
  [calcPath("aidSplits"), "tool2"],
  [calcPath("runWalkPace"), "tool3"],
  ["/poradniki/pierwszy-maraton", "tool4"],
  ["/poradniki/co-zabrac-na-zawody-biegowe", "tool5"],
];

export default function GuideFirst50kPage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.first50k.title"),
      description: tc("guides.first50k.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.first50k.name"), PATH)),
  ];

  return (
    <>
      <ArticleLayout
        title={tc("guides.first50k.name")}
        path={PATH}
        lead={tc("guides.first50k.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.first50k.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.first50k.${key}` as ContentKey) }))}
        related={relatedForGuide("pierwszy-bieg-na-50-km")}
        faq={{ title: tc("guides.first50k.faqTitle"), items: FAQ }}
      >
        {SECTIONS.map((s) => (
          <section key={s} className="flex max-w-prose flex-col gap-2">
            <SectionTitle size="lg">{tc(`guides.first50k.${s}Title` as ContentKey)}</SectionTitle>
            <p className="text-md text-ink">{tc(`guides.first50k.${s}Body` as ContentKey)}</p>
          </section>
        ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
