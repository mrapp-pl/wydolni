import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/plecak-i-kamizelka-biegowa";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-05";
export const MODIFIED = "2026-12-05";

export const SECTIONS = ["kinds", "choose", "fit", "load", "try"] as const;

export const metadata: Metadata = {
  title: tc("guides.vest.title"),
  description: tc("guides.vest.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.vest.title"),
    description: tc("guides.vest.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.vest.title"),
    description: tc("guides.vest.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.vest.faq.q${n}`),
  a: tc(`guides.vest.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/kalkulatory/trail", "toolTrail"],
  ["/narzedzia/torba-startowa", "toolBag"],
  ["/poradniki/jak-wybrac-buty-biegowe", "toolShoes"],
  ["/poradniki/trasa-biegu-gorskiego", "toolRoute"],
];

export default function VestGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.vest.title"),
      description: tc("guides.vest.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.vest.name"), PATH)),
  ];

  return (
    <>
    <ArticleLayout
        title={tc("guides.vest.name")}
        path={PATH}
        lead={tc("guides.vest.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.vest.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.vest.${key}` as ContentKey) }))}
        related={relatedForGuide("plecak-i-kamizelka-biegowa")}
        faq={{ title: tc("guides.vest.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc(`guides.vest.${s}Title` as ContentKey)}</SectionTitle>
          <p className="text-md text-ink">{tc(`guides.vest.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
