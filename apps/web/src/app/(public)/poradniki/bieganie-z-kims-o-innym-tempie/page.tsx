import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { relatedForGuide } from "@wydolni/core/related-content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";

const PATH = "/poradniki/bieganie-z-kims-o-innym-tempie";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.pairRun.title"),
  description: tc("guides.pairRun.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.pairRun.title"),
    description: tc("guides.pairRun.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.pairRun.title"),
    description: tc("guides.pairRun.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.pairRun.faq.q${n}`),
  a: tc(`guides.pairRun.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("handicap"), "toolHandicap"],
  [calcPath("paceGap"), "toolGap"],
  ["/narzedzia/rozny-tempo-razem", "toolPair"],
  ["/poradniki/jak-czytac-tempo", "toolPace"],
  ["/slownik/negative-split", "toolGlossary"],
] as const;

type SectionName = "why" | "pace" | "handicap" | "meet" | "warmup";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.pairRun.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.pairRun.${name}Body`)}</p>
    </section>
  );
}

export default function PairRunGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.pairRun.title"),
      description: tc("guides.pairRun.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.pairRun.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("bieganie-z-kims-o-innym-tempie")}
        title={tc("guides.pairRun.name")}
        path={PATH}
        lead={tc("guides.pairRun.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.pairRun.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.pairRun.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.pairRun.faqTitle"), items: FAQ }}
      >
      <Section name="why" />
      <Section name="pace" />
      <Section name="handicap" />
      <Section name="meet" />
      <Section name="warmup" />
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
