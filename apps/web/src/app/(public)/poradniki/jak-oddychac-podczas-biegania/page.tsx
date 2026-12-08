import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/jak-oddychac-podczas-biegania";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-03";
export const MODIFIED = "2026-12-03";

export const SECTIONS = ["talk", "slow", "rhythm", "mouth", "progress"] as const;

export const metadata: Metadata = {
  title: tc("guides.breathing.title"),
  description: tc("guides.breathing.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.breathing.title"),
    description: tc("guides.breathing.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.breathing.title"),
    description: tc("guides.breathing.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.breathing.faq.q${n}`),
  a: tc(`guides.breathing.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("trainingPaces"), "toolPaces"],
  ["/poradniki/jak-wolno-biegac", "toolEasy"],
  ["/narzedzia/marszobieg", "toolRunWalk"],
  ["/poradniki/jak-zaczac-biegac", "toolStart"],
  ["/poradniki/bieg-tempowy-co-to-jest", "toolTempo"],
  ["/slownik/tempo-rozmowne", "toolTalk"],
];

export default function BreathingGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.breathing.title"),
      description: tc("guides.breathing.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.breathing.name"), PATH)),
  ];

  return (
    <>
      <ArticleLayout
        title={tc("guides.breathing.name")}
        path={PATH}
        lead={tc("guides.breathing.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.breathing.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.breathing.${key}` as ContentKey) }))}
        related={relatedForGuide("jak-oddychac-podczas-biegania")}
        faq={{ title: tc("guides.breathing.faqTitle"), items: FAQ }}
      >
        {SECTIONS.map((s) => (
          <section key={s} className="flex max-w-prose flex-col gap-2">
            <SectionTitle size="lg">{tc(`guides.breathing.${s}Title` as ContentKey)}</SectionTitle>
            <p className="text-md text-ink">{tc(`guides.breathing.${s}Body` as ContentKey)}</p>
          </section>
        ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
