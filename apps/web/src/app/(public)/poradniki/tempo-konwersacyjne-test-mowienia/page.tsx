import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { relatedForGuide } from "@wydolni/core/related-content";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/tempo-konwersacyjne-test-mowienia";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-05";
export const MODIFIED = "2026-12-05";

export const metadata: Metadata = {
  title: tc("guides.talkTest.title"),
  description: tc("guides.talkTest.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.talkTest.title"),
    description: tc("guides.talkTest.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.talkTest.title"),
    description: tc("guides.talkTest.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.talkTest.faq.q${n}`),
  a: tc(`guides.talkTest.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("trainingPaces"), "toolPaces"],
  ["/poradniki/jak-wolno-biegac", "toolEasyPace"],
  ["/narzedzia/marszobieg", "toolRunWalk"],
  ["/poradniki/jak-oddychac-podczas-biegania", "toolBreathing"],
  ["/slownik/tempo-rozmowne", "toolGlossary"],
] as const;

const SECTIONS = ["what", "how", "limits", "when", "sources"] as const;

export default function TalkTestGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.talkTest.title"),
      description: tc("guides.talkTest.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.talkTest.name"), PATH)),
  ];

  return (
    <>
      <ArticleLayout
        related={relatedForGuide("tempo-konwersacyjne-test-mowienia")}
        title={tc("guides.talkTest.name")}
        path={PATH}
        lead={tc("guides.talkTest.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.talkTest.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.talkTest.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.talkTest.faqTitle"), items: FAQ }}
      >
        {SECTIONS.map((s) => (
          <section key={s} className="flex max-w-prose flex-col gap-2">
            <SectionTitle size="lg">{tc(`guides.talkTest.${s}Title` as ContentKey)}</SectionTitle>
            <p className="text-md text-ink">{tc(`guides.talkTest.${s}Body` as ContentKey)}</p>
          </section>
        ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
