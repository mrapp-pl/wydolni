import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/bieganie-na-urlopie";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-05";
export const MODIFIED = "2026-12-05";

export const SECTIONS = ["plan", "kit", "timing", "treadmill", "flex"] as const;

export const metadata: Metadata = {
  title: tc("guides.travel.title"),
  description: tc("guides.travel.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.travel.title"),
    description: tc("guides.travel.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.travel.title"),
    description: tc("guides.travel.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.travel.faq.q${n}`),
  a: tc(`guides.travel.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/bieganie", "toolCities"],
  ["/bieznie", "toolTracks"],
  ["/poradniki/jak-zmierzyc-trase-biegowa", "toolMeasure"],
  ["/narzedzia/torba-startowa", "toolBag"],
  ["/narzedzia/swiatlo-dnia", "toolDaylight"],
];

export default function TravelGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.travel.title"),
      description: tc("guides.travel.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.travel.name"), PATH)),
  ];

  return (
    <>
    <ArticleLayout
        title={tc("guides.travel.name")}
        path={PATH}
        lead={tc("guides.travel.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.travel.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.travel.${key}` as ContentKey) }))}
        related={relatedForGuide("bieganie-na-urlopie")}
        faq={{ title: tc("guides.travel.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc(`guides.travel.${s}Title` as ContentKey)}</SectionTitle>
          <p className="text-md text-ink">{tc(`guides.travel.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
