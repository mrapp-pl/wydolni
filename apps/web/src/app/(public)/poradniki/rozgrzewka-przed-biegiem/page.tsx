import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/rozgrzewka-przed-biegiem";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const SECTIONS = ["easy", "quality", "strides", "race", "short"] as const;

export const metadata: Metadata = {
  title: tc("guides.warmUp.title"),
  description: tc("guides.warmUp.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.warmUp.title"),
    description: tc("guides.warmUp.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.warmUp.title"),
    description: tc("guides.warmUp.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.warmUp.faq.q${n}`),
  a: tc(`guides.warmUp.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/narzedzia/stoper-interwalow", "toolIntervals"],
  ["/narzedzia/poranek-startu", "toolMorning"],
  ["/slownik/rozgrzewka", "toolWarmupTerm"],
  ["/slownik/przebiezki", "toolStridesTerm"],
  ["/kalkulatory/tempa-treningowe", "toolPaces"],
];

export default function WarmUpGuidePage() {
  const graph = [
    articleJsonLd({ headline: tc("guides.warmUp.title"), description: tc("guides.warmUp.description"), path: PATH, datePublished: PUBLISHED, dateModified: MODIFIED }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.warmUp.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.warmUp.name")}
        path={PATH}
        lead={tc("guides.warmUp.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.warmUp.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.warmUp.${key}` as ContentKey) }))}
        related={relatedForGuide("rozgrzewka-przed-biegiem")}
        faq={{ title: tc("guides.warmUp.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.warmUp.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.warmUp.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
