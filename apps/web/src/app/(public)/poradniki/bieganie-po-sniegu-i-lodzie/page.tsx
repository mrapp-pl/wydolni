import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { relatedForGuide } from "@wydolni/core/related-content";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/bieganie-po-sniegu-i-lodzie";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-04";
export const MODIFIED = "2026-12-04";

export const metadata: Metadata = {
  title: tc("guides.snowIce.title"),
  description: tc("guides.snowIce.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.snowIce.title"),
    description: tc("guides.snowIce.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.snowIce.title"),
    description: tc("guides.snowIce.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.snowIce.faq.q${n}`),
  a: tc(`guides.snowIce.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("outfit"), "toolOutfit"],
  [calcPath("daylight"), "toolDaylight"],
  ["/poradniki/ubior-na-bieganie-zima", "toolWinter"],
  ["/poradniki/bieganie-po-zmroku", "toolDark"],
] as const;

type SectionName = "pace" | "shoes" | "route" | "safety" | "after" | "sources";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <SectionTitle size="lg">{tc(`guides.snowIce.${name}Title`)}</SectionTitle>
      <p className="text-md text-ink">{tc(`guides.snowIce.${name}Body`)}</p>
    </section>
  );
}

export default function SnowIceGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.snowIce.title"),
      description: tc("guides.snowIce.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.snowIce.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("bieganie-po-sniegu-i-lodzie")}
        title={tc("guides.snowIce.name")}
        path={PATH}
        lead={tc("guides.snowIce.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.snowIce.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.snowIce.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.snowIce.faqTitle"), items: FAQ }}
      >
      <Section name="pace" />
      <Section name="shoes" />
      <Section name="route" />
      <Section name="safety" />
      <Section name="after" />
      <Section name="sources" />
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
