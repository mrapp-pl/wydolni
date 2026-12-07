import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/bieganie-ze-sluchawkami";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-05";
export const MODIFIED = "2026-12-05";

export const SECTIONS = ["awareness", "volume", "fit", "race", "rhythm"] as const;

export const metadata: Metadata = {
  title: tc("guides.headphones.title"),
  description: tc("guides.headphones.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.headphones.title"),
    description: tc("guides.headphones.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.headphones.title"),
    description: tc("guides.headphones.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.headphones.faq.q${n}`),
  a: tc(`guides.headphones.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/narzedzia/metronom-biegowy", "toolMetronome"],
  ["/poradniki/bieganie-po-zmroku", "toolDark"],
  ["/poradniki/etykieta-biegacza", "toolEtiquette"],
  ["/kalkulatory/tempa-treningowe", "toolPaces"],
  ["/poradniki/jak-wolno-biegac", "toolEasyPace"],
];

export default function HeadphonesGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.headphones.title"),
      description: tc("guides.headphones.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.headphones.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.headphones.name")}
        path={PATH}
        lead={tc("guides.headphones.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.headphones.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.headphones.${key}` as ContentKey) }))}
        related={relatedForGuide("bieganie-ze-sluchawkami")}
        faq={{ title: tc("guides.headphones.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc(`guides.headphones.${s}Title` as ContentKey)}</SectionTitle>
          <p className="text-md text-ink">{tc(`guides.headphones.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
