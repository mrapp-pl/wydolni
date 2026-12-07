import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/rodzaje-biegow";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-05";
export const MODIFIED = "2026-12-05";

export const SECTIONS = ["road", "trail", "cross", "ocr", "orienteering", "parkrun", "track", "relay"] as const;

export const metadata: Metadata = {
  title: tc("guides.runTypes.title"),
  description: tc("guides.runTypes.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.runTypes.title"),
    description: tc("guides.runTypes.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.runTypes.title"),
    description: tc("guides.runTypes.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.runTypes.faq.q${n}`),
  a: tc(`guides.runTypes.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/poradniki/dystanse-biegowe", "toolDistances"],
  ["/poradniki/pierwszy-parkrun", "toolParkrun"],
  ["/poradniki/bieznia-lekkoatletyczna", "toolTrack"],
  ["/poradniki/sztafeta-jak-zorganizowac", "toolRelay"],
  ["/kalkulatory/trail", "toolTrail"],
  ["/slownik/bieg-uliczny", "toolRoad"],
  ["/slownik/bieg-przelajowy", "toolCross"],
  ["/slownik/bieg-na-orientacje", "toolOrient"],
];

export default function RunTypesGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.runTypes.title"),
      description: tc("guides.runTypes.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.runTypes.name"), PATH)),
  ];

  return (
    <>
    <ArticleLayout
        title={tc("guides.runTypes.name")}
        path={PATH}
        lead={tc("guides.runTypes.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.runTypes.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.runTypes.${key}` as ContentKey) }))}
        related={relatedForGuide("rodzaje-biegow")}
        faq={{ title: tc("guides.runTypes.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc(`guides.runTypes.${s}Title` as ContentKey)}</SectionTitle>
          <p className="text-md text-ink">{tc(`guides.runTypes.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
